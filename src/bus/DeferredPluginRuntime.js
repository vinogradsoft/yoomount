import DeferredPluginEndpoint from "./DeferredPluginEndpoint";
import {
    ACTIVATE_DEFERRED_PLUGIN,
    DECLARE_PLUGIN_DEFINITION
} from "./DeferredPluginMessageNames";
import {
    createPluginDefinitionDescriptor,
    resolveAcceptedMessageDescriptors,
    resolveDeferredMessageOptions,
    resolvePluginDefinitionInstanceId,
    resolvePublishedMessageDescriptors,
    resolveSubscribedMessageDescriptors,
    supportsDeferredEndpoint
} from "./PluginDefinitionDescriptor";
import {
    resolveOptionalCapabilities,
    resolveRequiredCapabilities
} from "./PluginCapabilityDescriptor";
import {
    describeCapabilityRequirements,
    filterCapabilityRequirementIssues,
    summarizeCapabilityRequirementDiagnostics
} from "./CapabilityRequirementDiagnostics";
import {resolvePluginInstanceId} from "./PluginInstanceIdentity";
import {
    normalizeProvisioningMeta,
    resolveProvisioningInstanceId,
    resolveProvisioningPluginId
} from "./PluginProvisioningMeta";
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

function createBufferedEntry(message, {
    ttlMs = null
} = {}) {
    let bufferedAt = Date.now();
    return {
        bufferedAt: bufferedAt,
        expiresAt: typeof ttlMs === "number" ? bufferedAt + ttlMs : null,
        message: cloneValue(message)
    };
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolveEventInstanceId(event = null) {
    return resolveProvisioningInstanceId(event);
}

function createRecordKey(pluginId, instanceId = null) {
    let resolvedInstanceId = resolveString(instanceId);
    if (resolvedInstanceId != null) {
        return "instance:" + resolvedInstanceId;
    }

    let resolvedPluginId = resolveString(pluginId);
    return resolvedPluginId != null ? "plugin:" + resolvedPluginId : null;
}

function createRecord(definition, instanceId = null) {
    return {
        pluginId: definition.pluginId,
        instanceId: resolveString(instanceId),
        definition: cloneValue(definition),
        endpoint: null,
        definitionState: DEFERRED_DEFINITION_STATES.DECLARED,
        endpointState: null,
        activationState: DEFERRED_ACTIVATION_STATES.IDLE,
        activationTrigger: null,
        bufferedEntries: [],
        droppedCount: 0,
        expiredCount: 0,
        overflowDroppedCount: 0,
        overflowRejectedCount: 0,
        rejectedCount: 0,
        lastActivationError: null,
        lastTransitionAt: Date.now(),
        transitions: []
    };
}

function resolvePluginId(event) {
    return resolveProvisioningPluginId(event);
}

function hasInstanceSpecificRecord(record = null) {
    return record != null && resolveString(record.instanceId) != null;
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

function createTransportDiagnostics(definition = null) {
    return {
        accept: resolveAcceptedMessageDescriptors(definition),
        publish: resolvePublishedMessageDescriptors(definition),
        subscribe: resolveSubscribedMessageDescriptors(definition)
    };
}

function createDeferredMessageDiagnostics(definition = null) {
    let result = {};
    appendDeferredMessageDiagnostics(result, definition, resolveAcceptedMessageDescriptors(definition));
    appendDeferredMessageDiagnostics(result, definition, resolveSubscribedMessageDescriptors(definition), {
        source: "subscribe"
    });
    return result;
}

function appendDeferredMessageDiagnostics(target, definition = null, descriptors = {}, {
    source = null
} = {}) {
    for (let messageName of Object.getOwnPropertyNames(descriptors)) {
        if (Object.prototype.hasOwnProperty.call(target, messageName)) {
            continue;
        }
        let descriptor = descriptors[messageName];
        let options = resolveDeferredMessageOptions(definition, messageName);
        let diagnostics = {
            policy: options.policy
        };

        if (source != null) {
            diagnostics.source = source;
        }

        let family = resolveString(descriptor.family);
        if (family != null) {
            diagnostics.family = family;
        }

        let room = resolveString(descriptor.room);
        if (room != null) {
            diagnostics.room = room;
        }

        let scope = resolveString(descriptor.scope);
        if (scope != null) {
            diagnostics.scope = scope;
        }

        if (typeof options.ttlMs === "number") {
            diagnostics.ttlMs = options.ttlMs;
        }

        if (typeof options.bufferLimit === "number") {
            diagnostics.bufferLimit = options.bufferLimit;
        }

        let overflowPolicy = resolveString(options.overflowPolicy);
        if (overflowPolicy != null) {
            diagnostics.overflowPolicy = overflowPolicy;
        }

        target[messageName] = diagnostics;
    }
}

function hasSubscribedMessages(definition = null) {
    return Object.getOwnPropertyNames(resolveSubscribedMessageDescriptors(definition)).length > 0;
}

function createRequirementDescriptors(definition = null) {
    return {
        required: resolveRequiredCapabilities(definition),
        optional: resolveOptionalCapabilities(definition)
    };
}

function resolveDefinitionRoom(definition = null) {
    let runtime = definition != null && definition.runtime != null && typeof definition.runtime === "object"
        ? definition.runtime
        : null;
    return resolveString(runtime != null ? runtime.room : null);
}

function resolveRegisterMeta(definition = null) {
    return definition != null && definition.registerMeta != null && typeof definition.registerMeta === "object"
        ? definition.registerMeta
        : null;
}

function resolveSelfDescriptor(registerMeta = null) {
    return registerMeta != null && registerMeta.self != null && typeof registerMeta.self === "object"
        ? registerMeta.self
        : null;
}

function resolveLoaderMode(registerMeta = null, self = null) {
    let loader = registerMeta != null && registerMeta.loader != null && typeof registerMeta.loader === "object"
        ? registerMeta.loader
        : null;
    return resolveString(loader != null ? loader.mode : null)
        || (self != null && self.type === "module" ? "dom-module" : "classic-script");
}

function createActivationIssue(code, message, details = null) {
    let issue = {
        code: code,
        message: message
    };
    if (details != null) {
        issue.details = cloneValue(details);
    }
    return issue;
}

function createActivationDiagnostics(definition = null, record = null) {
    let registerMeta = resolveRegisterMeta(definition);
    let self = resolveSelfDescriptor(registerMeta);
    let selfSrc = resolveString(self != null ? self.src : null);
    let issues = [];

    if (registerMeta == null) {
        issues.push(createActivationIssue("missing-register-meta", "Deferred plugin activation requires registerMeta"));
    } else if (self == null) {
        issues.push(createActivationIssue("missing-self", "Deferred plugin activation requires registerMeta.self"));
    } else if (selfSrc == null) {
        issues.push(createActivationIssue("missing-self-src", "Deferred plugin activation requires registerMeta.self.src"));
    }

    if (record != null
        && (record.definitionState === DEFERRED_DEFINITION_STATES.FAILED
            || record.activationState === DEFERRED_ACTIVATION_STATES.FAILED)) {
        issues.push(createActivationIssue("activation-failed", "Deferred plugin activation failed", record.lastActivationError));
    }

    return {
        canActivate: issues.length === 0,
        endpointSupported: supportsDeferredEndpoint(definition),
        loaderMode: resolveLoaderMode(registerMeta, self),
        selfSrc: selfSrc,
        issues: issues
    };
}

function incrementCounter(target, key = null) {
    let counterKey = resolveString(key) || "none";
    target[counterKey] = (target[counterKey] || 0) + 1;
}

function createEmptyHealthSummary() {
    return {
        total: 0,
        bufferedCount: 0,
        droppedCount: 0,
        expiredCount: 0,
        overflowDroppedCount: 0,
        overflowRejectedCount: 0,
        rejectedCount: 0,
        states: {
            definition: {},
            endpoint: {},
            activation: {}
        }
    };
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
        this.capabilityResolver = null;
        this.sender = null;
        this.records = new Map();
        this.listeners = new Set();
    }

    getName() {
        return "DeferredPluginRuntime";
    }

    dispose() {
        this.listeners.clear();
        this.records.clear();
    }

    setSender(sender) {
        this.sender = sender;
    }

    setCapabilityResolver(capabilityResolver = null) {
        this.capabilityResolver = capabilityResolver;
        return this.capabilityResolver;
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
        let instanceId = resolvePluginDefinitionInstanceId(definition);
        let recordKey = createRecordKey(pluginId, instanceId);
        let storedDefinition = this.pluginDefinitionRegistry.upsert(definition);
        let currentRecord = this.records.get(recordKey) || createRecord(storedDefinition, instanceId);
        currentRecord.definition = cloneValue(storedDefinition);
        currentRecord.instanceId = instanceId;
        this.records.set(recordKey, currentRecord);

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

        let record = this.resolveProvisioningRecord({
            pluginId: pluginId,
            instanceId: resolveEventInstanceId(event)
        });
        return record != null && this.requestActivation({
            pluginId: record.pluginId,
            instanceId: record.instanceId
        }, {
            trigger: "explicit"
        });
    }

    handleDeferredAccept(endpoint, message) {
        return this.handleDeferredMessage(endpoint, message);
    }

    handleDeferredSubscribe(endpoint, message) {
        return this.handleDeferredMessage(endpoint, message);
    }

    handleDeferredMessage(endpoint, message) {
        let pluginId = endpoint != null && typeof endpoint.getName === "function"
            ? endpoint.getName()
            : null;
        let instanceId = endpoint != null && typeof endpoint.getInstanceId === "function"
            ? endpoint.getInstanceId()
            : null;
        if (pluginId == null) {
            return;
        }

        let record = this.resolveRecord({
            pluginId: pluginId,
            instanceId: instanceId
        });
        if (record == null) {
            return;
        }

        let messageName = message != null ? message.name : null;
        let options = endpoint != null && typeof endpoint.getDeferredMessageOptions === "function"
            ? endpoint.getDeferredMessageOptions(messageName)
            : {
                policy: endpoint.getDeferredPolicy(messageName),
                ttlMs: null
            };
        let policy = options.policy;
        if (policy === "reject") {
            record.rejectedCount += 1;
            this.requestActivation({
                pluginId: pluginId,
                instanceId: instanceId
            }, {
                trigger: "message",
                messageName: messageName
            });
            throw new Error('Deferred plugin "' + pluginId + '" rejected message "' + messageName + '" while inactive');
        }

        if (policy === "drop") {
            record.droppedCount += 1;
            this.emitStateChanged(record);
            return;
        }

        let bufferResult = {
            rejected: false
        };
        if (policy === "buffer") {
            this.pruneExpiredEntries(record);
            bufferResult = this.bufferDeferredMessage(record, message, options);
            this.emitStateChanged(record);
        }

        this.requestActivation({
            pluginId: pluginId,
            instanceId: instanceId
        }, {
            trigger: "message",
            messageName: messageName
        });

        if (bufferResult.rejected === true) {
            throw new Error('Deferred plugin "' + pluginId + '" rejected message "' + messageName + '" because its buffer is full');
        }
    }

    bufferDeferredMessage(record, message, options = {}) {
        let messageName = message != null ? message.name : null;
        let bufferLimit = typeof options.bufferLimit === "number" ? options.bufferLimit : null;
        if (bufferLimit == null) {
            record.bufferedEntries.push(createBufferedEntry(message, {
                ttlMs: options.ttlMs
            }));
            return {
                buffered: true,
                rejected: false
            };
        }

        let currentIndexes = this.collectBufferedEntryIndexes(record, messageName);
        if (currentIndexes.length < bufferLimit) {
            record.bufferedEntries.push(createBufferedEntry(message, {
                ttlMs: options.ttlMs
            }));
            return {
                buffered: true,
                rejected: false
            };
        }

        if (options.overflowPolicy === "reject") {
            record.overflowRejectedCount += 1;
            return {
                buffered: false,
                rejected: true
            };
        }

        if (options.overflowPolicy === "drop-newest" || bufferLimit === 0) {
            record.overflowDroppedCount += 1;
            return {
                buffered: false,
                rejected: false
            };
        }

        if (currentIndexes.length > 0) {
            record.bufferedEntries.splice(currentIndexes[0], 1);
            record.overflowDroppedCount += 1;
        }

        record.bufferedEntries.push(createBufferedEntry(message, {
            ttlMs: options.ttlMs
        }));
        return {
            buffered: true,
            rejected: false
        };
    }

    requestActivation(target, {trigger = "message", messageName = null} = {}) {
        let record = this.resolveRecord(target);
        if (record == null || this.sender == null) {
            return false;
        }

        if (record.activationState === DEFERRED_ACTIVATION_STATES.ACTIVATING) {
            return false;
        }

        let definition = record.definition != null
            ? record.definition
            : this.getDefinition({
                pluginId: record.pluginId,
                instanceId: record.instanceId
            });
        if (definition == null || definition.registerMeta == null) {
            return false;
        }

        record.activationState = DEFERRED_ACTIVATION_STATES.ACTIVATING;
        record.activationTrigger = messageName != null ? messageName : trigger;
        record.lastActivationError = null;
        this.transitionRecord(record, DEFERRED_DEFINITION_STATES.ACTIVATING, record.endpoint != null
            ? DEFERRED_ENDPOINT_STATES.HANDOFF
            : DEFERRED_ENDPOINT_STATES.DETACHED);

        let registerMeta = cloneValue(definition.registerMeta);
        registerMeta.target = {
            ...(registerMeta.target != null && typeof registerMeta.target === "object" ? registerMeta.target : {}),
            pluginId: record.pluginId,
            instanceId: record.instanceId
        };

        this.sender.sendMessage(createRuntimeJobMessage(REGISTER_PLUGIN, normalizeProvisioningMeta(registerMeta), {
            priority: 1
        }));

        return true;
    }

    handleRegisterComplete(event) {
        let pluginId = resolvePluginId(event);
        if (pluginId == null) {
            return;
        }

        let record = this.resolveProvisioningRecord({
            pluginId: pluginId,
            instanceId: resolveEventInstanceId(event)
        });
        if (record == null) {
            return;
        }

        let plugin = this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolve === "function"
            ? this.pluginInstanceResolver.resolve(record.instanceId != null
                ? {
                    pluginId: pluginId,
                    instanceId: record.instanceId
                }
                : pluginId)
            : null;
        if (plugin == null || plugin === record.endpoint) {
            return;
        }

        record.activationState = DEFERRED_ACTIVATION_STATES.ACTIVE;
        record.activationTrigger = null;
        record.lastActivationError = null;
        this.unsubscribeDeferredEndpoint(record.endpoint);
        this.transitionRecord(record, DEFERRED_DEFINITION_STATES.ACTIVE, DEFERRED_ENDPOINT_STATES.DETACHED);

        if (this.pluginRuntimeCoordinator != null
            && typeof this.pluginRuntimeCoordinator.subscribeDeclaredMessages === "function"
            && plugin != null
            && typeof plugin.getType === "function"
            && plugin.getType() === "hidden") {
            this.pluginRuntimeCoordinator.subscribeDeclaredMessages(plugin);
        }

        this.pruneExpiredEntries(record);
        let bufferedEntries = record.bufferedEntries.slice();
        record.bufferedEntries.length = 0;
        this.emitStateChanged(record);

        let sendReplayMessage = typeof this.sender.sendRawMessage === "function"
            ? this.sender.sendRawMessage.bind(this.sender)
            : this.sender.sendMessage.bind(this.sender);

        for (let i = 0; i < bufferedEntries.length; i++) {
            sendReplayMessage({
                head: "job",
                body: cloneValue(bufferedEntries[i].message)
            });
        }

        return {
            pluginId: pluginId,
            instanceId: record.instanceId,
            ready: resolveReady(plugin)
        };
    }

    handleLoadError(event) {
        let pluginId = resolvePluginId(event);
        if (pluginId == null) {
            return;
        }

        let record = this.resolveProvisioningRecord({
            pluginId: pluginId,
            instanceId: resolveEventInstanceId(event)
        });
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
            this.unsubscribeDeferredEndpoint(record.endpoint);
            if (typeof record.endpoint.setDefinitionDescriptor === "function") {
                record.endpoint.setDefinitionDescriptor(record.definition);
            }
            record.definitionState = DEFERRED_DEFINITION_STATES.DEFERRED;
            record.endpointState = DEFERRED_ENDPOINT_STATES.DEFERRED;
            this.subscribeDeferredEndpoint(record.endpoint);
            this.emitStateChanged(record);
            return record.endpoint;
        }

        let endpoint = new DeferredPluginEndpoint(record.pluginId, this, {
            instanceId: record.instanceId,
            definition: record.definition
        });
        record.endpoint = endpoint;
        record.definitionState = DEFERRED_DEFINITION_STATES.DEFERRED;
        record.endpointState = DEFERRED_ENDPOINT_STATES.DEFERRED;
        this.pluginRegistry.register(endpoint);
        this.subscribeDeferredEndpoint(endpoint);
        this.emitStateChanged(record);
        return endpoint;
    }

    subscribeDeferredEndpoint(endpoint) {
        if (endpoint == null
            || !hasSubscribedMessages(endpoint.getDefinitionDescriptor())
            || this.pluginRuntimeCoordinator == null
            || typeof this.pluginRuntimeCoordinator.subscribeDeclaredMessages !== "function") {
            return false;
        }

        this.pluginRuntimeCoordinator.subscribeDeclaredMessages(endpoint);
        return true;
    }

    unsubscribeDeferredEndpoint(endpoint) {
        if (endpoint == null
            || !hasSubscribedMessages(endpoint.getDefinitionDescriptor())
            || this.pluginRuntimeCoordinator == null
            || typeof this.pluginRuntimeCoordinator.unsubscribeDeclaredMessages !== "function") {
            return false;
        }

        this.pluginRuntimeCoordinator.unsubscribeDeclaredMessages(endpoint);
        return true;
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

    getRecordsByPluginId(pluginId) {
        let resolvedPluginId = resolveString(pluginId);
        if (resolvedPluginId == null) {
            return [];
        }

        return Array.from(this.records.values()).filter((record) => record.pluginId === resolvedPluginId);
    }

    getUniqueRecordByPluginId(pluginId) {
        let records = this.getRecordsByPluginId(pluginId);
        return records.length === 1 ? records[0] : null;
    }

    getRecordByRuntimeInstanceId(instanceId) {
        let resolvedInstanceId = resolveString(instanceId);
        if (resolvedInstanceId == null) {
            return null;
        }

        let records = Array.from(this.records.values());
        for (let i = 0; i < records.length; i++) {
            let endpoint = records[i].endpoint;
            if (resolvePluginInstanceId(endpoint) === resolvedInstanceId) {
                return records[i];
            }
        }

        return null;
    }

    resolveRecord(target) {
        if (typeof target === "string") {
            return this.getUniqueRecordByPluginId(target);
        }

        let pluginId = target != null && typeof target === "object"
            ? resolveString(target.pluginId)
            : null;
        let instanceId = target != null && typeof target === "object"
            ? resolveString(target.instanceId)
            : null;

        if (instanceId != null) {
            let record = this.records.get(createRecordKey(pluginId, instanceId));
            return record != null ? record : this.getRecordByRuntimeInstanceId(instanceId);
        }

        if (pluginId == null) {
            return null;
        }

        return this.getUniqueRecordByPluginId(pluginId);
    }

    resolveProvisioningRecord(target) {
        let pluginId = target != null && typeof target === "object"
            ? resolveString(target.pluginId)
            : null;
        let instanceId = target != null && typeof target === "object"
            ? resolveString(target.instanceId)
            : null;

        if (pluginId == null) {
            return null;
        }
        if (instanceId != null) {
            return this.resolveRecord({
                pluginId: pluginId,
                instanceId: instanceId
            });
        }

        let record = this.resolveRecord({
            pluginId: pluginId,
            instanceId: null
        });
        return hasInstanceSpecificRecord(record) ? null : record;
    }

    getByPluginId(pluginId) {
        let record = this.resolveRecord(pluginId);
        return record != null ? this.describeRecord(record) : null;
    }

    listByPluginId(pluginId) {
        return this.getRecordsByPluginId(pluginId).map((record) => this.describeRecord(record));
    }

    getByInstanceId(instanceId) {
        let record = this.resolveRecord({
            instanceId: instanceId
        });
        return record != null ? this.describeRecord(record) : null;
    }

    getBufferedSummary(pluginId) {
        let record = this.resolveRecord(pluginId);
        if (record == null) {
            return null;
        }

        this.pruneExpiredEntries(record);
        return {
            bufferedCount: record.bufferedEntries.length,
            bufferedNames: this.collectBufferedNames(record),
            droppedCount: record.droppedCount,
            expiredCount: record.expiredCount,
            overflowDroppedCount: record.overflowDroppedCount,
            overflowRejectedCount: record.overflowRejectedCount,
            rejectedCount: record.rejectedCount
        };
    }

    getBufferedMessages(pluginId) {
        let record = this.resolveRecord(pluginId);
        if (record == null) {
            return [];
        }

        this.pruneExpiredEntries(record);
        return record.bufferedEntries.map((entry, index) => ({
            index: index,
            name: entry.message != null ? entry.message.name : null,
            family: entry.message != null ? entry.message.family : null,
            room: entry.message != null ? entry.message.room : null,
            meta: cloneValue(entry.message != null ? entry.message.meta : null),
            bufferedAt: entry.bufferedAt,
            expiresAt: entry.expiresAt
        }));
    }

    getTransitions(pluginId) {
        let record = this.resolveRecord(pluginId);
        return record != null
            ? record.transitions.map((item) => ({
                ...item
            }))
            : [];
    }

    getMessageDiagnostics(ref) {
        let record = this.resolveRecord(ref);
        return record != null
            ? createDeferredMessageDiagnostics(record.definition)
            : {};
    }

    getRequirementDiagnostics(ref) {
        let record = this.resolveRecord(ref);
        return record != null
            ? describeCapabilityRequirements(createRequirementDescriptors(record.definition), this.capabilityResolver)
            : null;
    }

    getActivationDiagnostics(ref) {
        let record = this.resolveRecord(ref);
        return record != null ? createActivationDiagnostics(record.definition, record) : null;
    }

    listActivationIssues(options = {}) {
        let includeNonLazy = options != null && options.includeNonLazy === true;
        let issues = [];
        for (let record of this.records.values()) {
            if (includeNonLazy !== true
                && (record.definition == null
                    || record.definition.runtime == null
                    || record.definition.runtime.lazyLoad !== true)) {
                continue;
            }

            let diagnostics = createActivationDiagnostics(record.definition, record);
            if (diagnostics.issues.length < 1) {
                continue;
            }

            issues.push({
                pluginId: record.pluginId,
                instanceId: record.instanceId,
                definitionState: record.definitionState,
                endpointState: record.endpointState,
                activationState: record.activationState,
                activationDiagnostics: diagnostics
            });
        }

        return issues;
    }

    listRequirementIssues(options = {}) {
        let issues = [];
        for (let record of this.records.values()) {
            let requirements = createRequirementDescriptors(record.definition);
            let diagnostics = describeCapabilityRequirements(requirements, this.capabilityResolver);
            let requirementIssues = filterCapabilityRequirementIssues(diagnostics, options);
            if (requirementIssues.required.length < 1 && requirementIssues.optional.length < 1) {
                continue;
            }

            issues.push({
                pluginId: record.pluginId,
                instanceId: record.instanceId,
                definitionState: record.definitionState,
                endpointState: record.endpointState,
                activationState: record.activationState,
                requirementSummary: summarizeCapabilityRequirementDiagnostics(diagnostics),
                issueSummary: summarizeCapabilityRequirementDiagnostics(requirementIssues),
                required: requirementIssues.required,
                optional: requirementIssues.optional
            });
        }

        return issues;
    }

    getHealth(options = {}) {
        let summary = createEmptyHealthSummary();
        for (let record of this.records.values()) {
            this.pruneExpiredEntries(record);
            summary.total += 1;
            summary.bufferedCount += record.bufferedEntries.length;
            summary.droppedCount += record.droppedCount;
            summary.expiredCount += record.expiredCount;
            summary.overflowDroppedCount += record.overflowDroppedCount;
            summary.overflowRejectedCount += record.overflowRejectedCount;
            summary.rejectedCount += record.rejectedCount;
            incrementCounter(summary.states.definition, record.definitionState);
            incrementCounter(summary.states.endpoint, record.endpointState);
            incrementCounter(summary.states.activation, record.activationState);
        }

        let activationIssues = this.listActivationIssues(options);
        let requirementIssues = this.listRequirementIssues(options);

        return {
            healthy: activationIssues.length === 0 && requirementIssues.length === 0,
            summary: summary,
            issues: {
                activation: activationIssues.length,
                requirements: requirementIssues.length
            },
            activationIssues: activationIssues,
            requirementIssues: requirementIssues
        };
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

    collectBufferedEntryIndexes(record, messageName) {
        let indexes = [];
        for (let i = 0; i < record.bufferedEntries.length; i++) {
            let entryName = record.bufferedEntries[i] != null && record.bufferedEntries[i].message != null
                ? record.bufferedEntries[i].message.name
                : null;
            if (entryName === messageName) {
                indexes.push(i);
            }
        }
        return indexes;
    }

    pruneExpiredEntries(record) {
        if (record == null || record.bufferedEntries.length === 0) {
            return 0;
        }

        let now = Date.now();
        let activeEntries = [];
        let expiredCount = 0;
        for (let i = 0; i < record.bufferedEntries.length; i++) {
            let entry = record.bufferedEntries[i];
            if (entry != null && typeof entry.expiresAt === "number" && entry.expiresAt <= now) {
                expiredCount += 1;
                continue;
            }
            activeEntries.push(entry);
        }

        if (expiredCount === 0) {
            return 0;
        }

        record.bufferedEntries = activeEntries;
        record.expiredCount += expiredCount;
        return expiredCount;
    }

    describeRecord(record) {
        this.pruneExpiredEntries(record);
        let pluginId = record.pluginId;
        let plugin = this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolve === "function"
            ? this.pluginInstanceResolver.resolve(record.instanceId != null
                ? {
                    pluginId: pluginId,
                    instanceId: record.instanceId
                }
                : pluginId)
            : null;
        let oldestBufferedAt = record.bufferedEntries.length > 0
            ? record.bufferedEntries[0].bufferedAt
            : null;
        let newestBufferedAt = record.bufferedEntries.length > 0
            ? record.bufferedEntries[record.bufferedEntries.length - 1].bufferedAt
            : null;
        let requirements = createRequirementDescriptors(record.definition);
        let requirementDiagnostics = describeCapabilityRequirements(
            requirements,
            this.capabilityResolver
        );

        return {
            pluginId: pluginId,
            instanceId: record.instanceId || resolvePluginInstanceId(plugin),
            room: resolveDefinitionRoom(record.definition),
            definitionState: record.definitionState,
            endpointState: record.endpointState,
            activationState: record.activationState,
            ready: plugin != null ? resolveReady(plugin) : false,
            activationTrigger: record.activationTrigger,
            activationDiagnostics: createActivationDiagnostics(record.definition, record),
            transportDescriptors: createTransportDiagnostics(record.definition),
            requirements: requirements,
            requirementSummary: summarizeCapabilityRequirementDiagnostics(requirementDiagnostics),
            deferredMessages: createDeferredMessageDiagnostics(record.definition),
            bufferedCount: record.bufferedEntries.length,
            bufferedNames: this.collectBufferedNames(record),
            droppedCount: record.droppedCount,
            expiredCount: record.expiredCount,
            overflowDroppedCount: record.overflowDroppedCount,
            overflowRejectedCount: record.overflowRejectedCount,
            rejectedCount: record.rejectedCount,
            oldestBufferedAt: oldestBufferedAt,
            newestBufferedAt: newestBufferedAt,
            lastActivationError: cloneValue(record.lastActivationError),
            lastTransitionAt: record.lastTransitionAt
        };
    }

    getDefinition(ref, instanceId = null) {
        let target = ref != null && typeof ref === "object"
            ? ref
            : resolveString(instanceId) != null
                ? {
                    pluginId: ref,
                    instanceId: instanceId
                }
                : ref;
        return this.pluginDefinitionRegistry != null && typeof this.pluginDefinitionRegistry.getDefinition === "function"
            ? this.pluginDefinitionRegistry.getDefinition(target)
            : null;
    }

    resolvePluginId(plugin) {
        return this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolvePluginId === "function"
            ? this.pluginInstanceResolver.resolvePluginId(plugin)
            : null;
    }
}
