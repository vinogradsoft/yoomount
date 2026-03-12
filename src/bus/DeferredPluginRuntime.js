import DeferredPluginEndpoint from "./DeferredPluginEndpoint";
import {
    ACTIVATE_DEFERRED_PLUGIN,
    DECLARE_PLUGIN_DEFINITION
} from "./DeferredPluginMessageNames";
import {
    createPluginDefinitionDescriptor,
    supportsDeferredEndpoint
} from "./PluginDefinitionDescriptor";
import {resolvePluginInstanceId} from "./PluginInstanceIdentity";
import {resolveProvisioningPluginId} from "./PluginProvisioningMeta";
import {
    createRuntimeJobMessage,
    LOAD_ERROR,
    REGISTER_COMPLETE,
    REGISTER_PLUGIN,
    resolveRuntimeMessageDescriptor
} from "./RuntimeMessageNames";

const DEFERRED_DEFINITION_STATES = Object.freeze({
    DECLARED: "declared",
    DEFERRED: "deferred",
    ACTIVATING: "activating",
    ACTIVE: "active",
    FAILED: "failed",
    UNLOADED: "unloaded"
});

const DEFERRED_ENDPOINT_STATES = Object.freeze({
    DEFERRED: "deferred",
    HANDOFF: "handoff",
    DETACHED: "detached",
    DISPOSED: "disposed"
});

const DEFERRED_ACTIVATION_STATES = Object.freeze({
    IDLE: "idle",
    ACTIVATING: "activating",
    ACTIVE: "active",
    FAILED: "failed"
});

const DEFAULT_TRANSITION_LIMIT = 20;

function cloneValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneValue(value[key]);
        }
        return result;
    }

    return value;
}

function createBufferedEntry(message) {
    let bufferedAt = Date.now();
    return {
        bufferedAt: bufferedAt,
        message: cloneValue(message)
    };
}

function createRecord(definition) {
    return {
        pluginId: definition.pluginId,
        endpoint: null,
        definitionState: DEFERRED_DEFINITION_STATES.DECLARED,
        endpointState: null,
        activationState: DEFERRED_ACTIVATION_STATES.IDLE,
        activationTrigger: null,
        bufferedEntries: [],
        lastActivationError: null,
        lastTransitionAt: Date.now(),
        transitions: []
    };
}

function resolvePluginId(event) {
    return resolveProvisioningPluginId(event);
}

function resolveReady(plugin) {
    if (plugin != null && typeof plugin.isReady === "function") {
        let ready = plugin.isReady();
        if (typeof ready === "boolean") {
            return ready;
        }
    }
    return true;
}

export {
    DEFERRED_ACTIVATION_STATES,
    DEFERRED_DEFINITION_STATES,
    DEFERRED_ENDPOINT_STATES
};

export default class DeferredPluginRuntime {

    constructor(pluginRegistry, pluginDefinitionRegistry, pluginInstanceResolver, pluginRuntimeCoordinator = null) {
        this.pluginRegistry = pluginRegistry;
        this.pluginDefinitionRegistry = pluginDefinitionRegistry;
        this.pluginInstanceResolver = pluginInstanceResolver;
        this.pluginRuntimeCoordinator = pluginRuntimeCoordinator;
        this.sender = null;
        this.records = new Map();
        this.listeners = new Set();
    }

    getName() {
        return "DeferredPluginRuntime";
    }

    setSender(sender) {
        this.sender = sender;
    }

    getTransportMessageDescriptors() {
        return {
            accept: {
                [DECLARE_PLUGIN_DEFINITION]: resolveRuntimeMessageDescriptor(DECLARE_PLUGIN_DEFINITION),
                [ACTIVATE_DEFERRED_PLUGIN]: resolveRuntimeMessageDescriptor(ACTIVATE_DEFERRED_PLUGIN)
            },
            publish: {},
            subscribe: {
                [REGISTER_COMPLETE]: resolveRuntimeMessageDescriptor(REGISTER_COMPLETE),
                [LOAD_ERROR]: resolveRuntimeMessageDescriptor(LOAD_ERROR)
            }
        };
    }

    getTransportHandlers() {
        return {
            accept: {
                [DECLARE_PLUGIN_DEFINITION]: this.declareDefinition,
                [ACTIVATE_DEFERRED_PLUGIN]: this.activateDefinition
            },
            subscribe: {
                [REGISTER_COMPLETE]: this.handleRegisterComplete,
                [LOAD_ERROR]: this.handleLoadError
            }
        };
    }

    declareDefinition(event) {
        let definition = createPluginDefinitionDescriptor(event != null ? event.meta : null);
        if (definition == null) {
            return null;
        }

        let pluginId = definition.pluginId;
        let storedDefinition = this.pluginDefinitionRegistry.upsert(definition);
        let currentRecord = this.records.get(pluginId) || createRecord(storedDefinition);
        this.records.set(pluginId, currentRecord);

        if (supportsDeferredEndpoint(storedDefinition)) {
            this.ensureEndpoint(currentRecord);
            return currentRecord;
        }

        currentRecord.definitionState = DEFERRED_DEFINITION_STATES.DECLARED;
        currentRecord.endpointState = DEFERRED_ENDPOINT_STATES.DETACHED;
        currentRecord.lastTransitionAt = Date.now();
        this.emitStateChanged(currentRecord);
        return currentRecord;
    }

    activateDefinition(event) {
        let pluginId = resolvePluginId(event);
        if (pluginId == null) {
            return false;
        }

        return this.requestActivation(pluginId, {
            trigger: "explicit"
        });
    }

    handleDeferredAccept(endpoint, message) {
        let pluginId = endpoint != null && typeof endpoint.getName === "function"
            ? endpoint.getName()
            : null;
        if (pluginId == null) {
            return;
        }

        let record = this.records.get(pluginId);
        if (record == null) {
            return;
        }

        let policy = endpoint.getDeferredPolicy(message != null ? message.name : null);
        if (policy === "reject") {
            this.requestActivation(pluginId, {
                trigger: "message",
                messageName: message != null ? message.name : null
            });
            throw new Error('Deferred plugin "' + pluginId + '" rejected message "' + message.name + '" while inactive');
        }

        if (policy === "buffer") {
            record.bufferedEntries.push(createBufferedEntry(message));
            this.emitStateChanged(record);
        }

        this.requestActivation(pluginId, {
            trigger: "message",
            messageName: message != null ? message.name : null
        });
    }

    requestActivation(pluginId, {trigger = "message", messageName = null} = {}) {
        let record = this.records.get(pluginId);
        if (record == null || this.sender == null) {
            return false;
        }

        if (record.activationState === DEFERRED_ACTIVATION_STATES.ACTIVATING) {
            return false;
        }

        let definition = this.getDefinition(pluginId);
        if (definition == null || definition.registerMeta == null) {
            return false;
        }

        record.activationState = DEFERRED_ACTIVATION_STATES.ACTIVATING;
        record.activationTrigger = messageName != null ? messageName : trigger;
        record.lastActivationError = null;
        this.transitionRecord(record, DEFERRED_DEFINITION_STATES.ACTIVATING, record.endpoint != null
            ? DEFERRED_ENDPOINT_STATES.HANDOFF
            : DEFERRED_ENDPOINT_STATES.DETACHED);

        this.sender.sendMessage(createRuntimeJobMessage(REGISTER_PLUGIN, cloneValue(definition.registerMeta), {
            priority: 1
        }));

        return true;
    }

    handleRegisterComplete(event) {
        let pluginId = resolvePluginId(event);
        if (pluginId == null) {
            return;
        }

        let record = this.records.get(pluginId);
        if (record == null) {
            return;
        }

        let plugin = this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolve === "function"
            ? this.pluginInstanceResolver.resolve(pluginId)
            : null;
        if (plugin == null || plugin === record.endpoint) {
            return;
        }

        record.activationState = DEFERRED_ACTIVATION_STATES.ACTIVE;
        record.activationTrigger = null;
        record.lastActivationError = null;
        this.transitionRecord(record, DEFERRED_DEFINITION_STATES.ACTIVE, DEFERRED_ENDPOINT_STATES.DETACHED);

        if (this.pluginRuntimeCoordinator != null
            && typeof this.pluginRuntimeCoordinator.subscribeDeclaredMessages === "function"
            && plugin != null
            && typeof plugin.getType === "function"
            && plugin.getType() === "hidden") {
            this.pluginRuntimeCoordinator.subscribeDeclaredMessages(plugin);
        }

        let bufferedEntries = record.bufferedEntries.slice();
        record.bufferedEntries.length = 0;
        this.emitStateChanged(record);

        for (let i = 0; i < bufferedEntries.length; i++) {
            this.sender.sendMessage({
                head: "job",
                body: cloneValue(bufferedEntries[i].message)
            });
        }

        return {
            pluginId: pluginId,
            ready: resolveReady(plugin)
        };
    }

    handleLoadError(event) {
        let pluginId = resolvePluginId(event);
        if (pluginId == null) {
            return;
        }

        let record = this.records.get(pluginId);
        if (record == null) {
            return;
        }

        record.activationState = DEFERRED_ACTIVATION_STATES.FAILED;
        record.lastActivationError = cloneValue(event != null ? event.meta : null);
        this.transitionRecord(record, DEFERRED_DEFINITION_STATES.FAILED, record.endpoint != null
            ? DEFERRED_ENDPOINT_STATES.DEFERRED
            : DEFERRED_ENDPOINT_STATES.DETACHED);
    }

    ensureEndpoint(record) {
        if (record.endpoint != null) {
            record.definitionState = DEFERRED_DEFINITION_STATES.DEFERRED;
            record.endpointState = DEFERRED_ENDPOINT_STATES.DEFERRED;
            this.emitStateChanged(record);
            return record.endpoint;
        }

        let endpoint = new DeferredPluginEndpoint(record.pluginId, this);
        record.endpoint = endpoint;
        record.definitionState = DEFERRED_DEFINITION_STATES.DEFERRED;
        record.endpointState = DEFERRED_ENDPOINT_STATES.DEFERRED;
        this.pluginRegistry.register(endpoint);
        this.emitStateChanged(record);
        return endpoint;
    }

    transitionRecord(record, definitionState, endpointState) {
        let fromDefinitionState = record.definitionState;
        let fromEndpointState = record.endpointState;
        let now = Date.now();

        record.definitionState = definitionState;
        record.endpointState = endpointState;
        record.lastTransitionAt = now;
        record.transitions.push({
            at: now,
            from: fromEndpointState != null ? fromEndpointState : fromDefinitionState,
            to: endpointState != null ? endpointState : definitionState
        });

        if (record.transitions.length > DEFAULT_TRANSITION_LIMIT) {
            record.transitions.splice(0, record.transitions.length - DEFAULT_TRANSITION_LIMIT);
        }

        this.emitStateChanged(record);
    }

    list() {
        return Array.from(this.records.values()).map((record) => this.describeRecord(record));
    }

    getByPluginId(pluginId) {
        let record = this.records.get(pluginId);
        return record != null ? this.describeRecord(record) : null;
    }

    getByInstanceId(instanceId) {
        if (typeof instanceId !== "string" || instanceId.length < 1) {
            return null;
        }

        let plugin = this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolve === "function"
            ? this.pluginInstanceResolver.resolve({
                instanceId: instanceId
            })
            : null;
        if (plugin == null) {
            return null;
        }

        let pluginId = this.resolvePluginId(plugin);
        if (pluginId == null) {
            return null;
        }

        let record = this.records.get(pluginId);
        return record != null ? this.describeRecord(record) : null;
    }

    getBufferedSummary(pluginId) {
        let record = this.records.get(pluginId);
        if (record == null) {
            return null;
        }

        return {
            bufferedCount: record.bufferedEntries.length,
            bufferedNames: this.collectBufferedNames(record)
        };
    }

    getBufferedMessages(pluginId) {
        let record = this.records.get(pluginId);
        if (record == null) {
            return [];
        }

        return record.bufferedEntries.map((entry, index) => ({
            index: index,
            name: entry.message != null ? entry.message.name : null,
            meta: cloneValue(entry.message != null ? entry.message.meta : null),
            bufferedAt: entry.bufferedAt
        }));
    }

    getTransitions(pluginId) {
        let record = this.records.get(pluginId);
        return record != null
            ? record.transitions.map((item) => ({
                ...item
            }))
            : [];
    }

    subscribe(listener) {
        if (typeof listener !== "function") {
            return false;
        }
        this.listeners.add(listener);
        return listener;
    }

    unsubscribe(listener) {
        return this.listeners.delete(listener);
    }

    emitStateChanged(record) {
        let descriptor = this.describeRecord(record);
        for (let listener of this.listeners) {
            listener(descriptor);
        }
    }

    collectBufferedNames(record) {
        let names = [];
        for (let i = 0; i < record.bufferedEntries.length; i++) {
            let name = record.bufferedEntries[i] != null && record.bufferedEntries[i].message != null
                ? record.bufferedEntries[i].message.name
                : null;
            if (typeof name === "string" && names.indexOf(name) === -1) {
                names.push(name);
            }
        }
        return names;
    }

    describeRecord(record) {
        let pluginId = record.pluginId;
        let plugin = this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolve === "function"
            ? this.pluginInstanceResolver.resolve(pluginId)
            : null;
        let oldestBufferedAt = record.bufferedEntries.length > 0
            ? record.bufferedEntries[0].bufferedAt
            : null;
        let newestBufferedAt = record.bufferedEntries.length > 0
            ? record.bufferedEntries[record.bufferedEntries.length - 1].bufferedAt
            : null;

        return {
            pluginId: pluginId,
            instanceId: resolvePluginInstanceId(plugin),
            definitionState: record.definitionState,
            endpointState: record.endpointState,
            activationState: record.activationState,
            ready: plugin != null ? resolveReady(plugin) : false,
            activationTrigger: record.activationTrigger,
            bufferedCount: record.bufferedEntries.length,
            bufferedNames: this.collectBufferedNames(record),
            oldestBufferedAt: oldestBufferedAt,
            newestBufferedAt: newestBufferedAt,
            lastActivationError: cloneValue(record.lastActivationError),
            lastTransitionAt: record.lastTransitionAt
        };
    }

    getDefinition(pluginId) {
        return this.pluginDefinitionRegistry != null && typeof this.pluginDefinitionRegistry.getDefinition === "function"
            ? this.pluginDefinitionRegistry.getDefinition(pluginId)
            : null;
    }

    resolvePluginId(plugin) {
        return this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolvePluginId === "function"
            ? this.pluginInstanceResolver.resolvePluginId(plugin)
            : null;
    }
}
