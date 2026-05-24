import {resolvePluginInstanceId} from "./PluginInstanceIdentity";
import {
    normalizeTransportMessageDescriptors
} from "./TransportMessageDescriptor";
import {
    resolveAcceptedMessageDescriptors,
    resolvePublishedMessageDescriptors,
    resolvePluginDefinitionDescriptor,
    resolveSubscribedMessageDescriptors
} from "./PluginDefinitionDescriptor";
import {
    resolveDeclaredCapabilities,
    resolveOptionalCapabilities,
    resolveRequiredCapabilities
} from "./PluginCapabilityDescriptor";
import {createVisualRuntimeProfileDescriptor} from "./VisualRuntimeProfile";
import {resolvePluginId} from "./PluginIdentity";
import {resolveTransportHandlers} from "./TransportHandlerContract";

export const PLUGIN_RUNTIME_STATES = Object.freeze({
    ACTIVE: "active",
    DEFERRED: "deferred",
    SUSPENDED: "suspended",
    FAILED: "failed",
    UNLOADED: "unloaded"
});

function getMessageNames(map) {
    if (map == null || typeof map !== "object") {
        return [];
    }

    return Object.getOwnPropertyNames(map);
}

function getFunctionHandlerNames(map) {
    if (map == null || typeof map !== "object") {
        return [];
    }

    return Object.getOwnPropertyNames(map).filter((name) => typeof map[name] === "function");
}

function createTransportHandlerSectionCoverage(declared = [], handlers = []) {
    let declaredSet = new Set(declared);
    let handlerSet = new Set(handlers);
    let missing = declared.filter((name) => !handlerSet.has(name));
    let extra = handlers.filter((name) => !declaredSet.has(name));

    return {
        declared: declared,
        handlers: handlers,
        missing: missing,
        extra: extra,
        complete: missing.length === 0
    };
}

function createTransportHandlerCoverage(plugin, acceptedDescriptors = {}, subscribedDescriptors = {}) {
    let handlers = resolveTransportHandlers(plugin);
    let accept = createTransportHandlerSectionCoverage(
        getMessageNames(acceptedDescriptors),
        getFunctionHandlerNames(handlers.accept)
    );
    let subscribe = createTransportHandlerSectionCoverage(
        getMessageNames(subscribedDescriptors),
        getFunctionHandlerNames(handlers.subscribe)
    );

    return {
        complete: accept.complete && subscribe.complete,
        missingCount: accept.missing.length + subscribe.missing.length,
        extraCount: accept.extra.length + subscribe.extra.length,
        accept: accept,
        subscribe: subscribe
    };
}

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

function resolveInstanceId(plugin) {
    return resolvePluginInstanceId(plugin);
}

function resolvePluginType(plugin) {
    if (plugin == null || typeof plugin.getType !== "function") {
        return null;
    }

    let pluginType = plugin.getType();
    return typeof pluginType === "string" && pluginType.length > 0
        ? pluginType
        : null;
}

function resolveDefinitionRuntimeRoom(definition = null) {
    let runtime = definition != null && definition.runtime != null && typeof definition.runtime === "object"
        ? definition.runtime
        : null;
    return typeof (runtime != null ? runtime.room : null) === "string" && runtime.room.length > 0
        ? runtime.room
        : null;
}

function resolveRuntimeRoom(plugin, definition = null) {
    if (plugin == null || typeof plugin !== "object") {
        return resolveDefinitionRuntimeRoom(definition);
    }

    if (typeof plugin.getRuntimeRoom === "function") {
        let room = plugin.getRuntimeRoom();
        return typeof room === "string" && room.length > 0
            ? room
            : null;
    }

    if (typeof plugin.runtimeRoom === "string" && plugin.runtimeRoom.length > 0) {
        return plugin.runtimeRoom;
    }

    return resolveDefinitionRuntimeRoom(definition);
}

function resolveReady(plugin) {
    if (plugin == null || typeof plugin.isReady !== "function") {
        return null;
    }

    let ready = plugin.isReady();
    return typeof ready === "boolean" ? ready : null;
}

function resolveRuntimeState(plugin) {
    if (plugin == null || typeof plugin.getRuntimeState !== "function") {
        return null;
    }

    let runtimeState = plugin.getRuntimeState();
    return typeof runtimeState === "string" && runtimeState.length > 0
        ? runtimeState
        : null;
}

function resolveDeclaredTransport(plugin, key) {
    if (plugin == null || typeof plugin.getTransportMessageDescriptors !== "function") {
        return {};
    }

    let transport = plugin.getTransportMessageDescriptors();
    let descriptors = transport != null && typeof transport === "object"
        ? transport[key]
        : null;
    return normalizeTransportMessageDescriptors(descriptors);
}

function resolveDeclaredCapabilityDescriptors(plugin, definition = null) {
    let definitionCapabilities = resolveDeclaredCapabilities(definition);
    if (definitionCapabilities.length > 0) {
        return definitionCapabilities;
    }

    if (plugin == null || typeof plugin.getCapabilityDeclarations !== "function") {
        return [];
    }

    let capabilities = plugin.getCapabilityDeclarations();
    return Array.isArray(capabilities)
        ? cloneValue(capabilities)
        : [];
}

function resolveRequirementDescriptors(definition = null) {
    return {
        required: resolveRequiredCapabilities(definition),
        optional: resolveOptionalCapabilities(definition)
    };
}

function resolveRuntimeProfile(plugin) {
    if (plugin == null || typeof plugin.getRuntimeProfile !== "function") {
        return null;
    }

    let runtimeProfile = plugin.getRuntimeProfile();
    return typeof runtimeProfile === "string" && runtimeProfile.length > 0
        ? runtimeProfile
        : null;
}

function resolveDefinitionRuntimeProfileInput(definition = null) {
    return definition != null && definition.runtime != null && typeof definition.runtime === "object"
        ? definition.runtime.defaultProfile
        : null;
}

export function createPluginRuntimeDescriptor(plugin, {
    pluginId = null,
    instanceId = null,
    pluginType = null,
    runtimeState = null,
    ready = null,
    acceptingMessages = null,
    subscriptionsEnabled = null,
    definition = null
} = {}) {
    if (plugin == null || typeof plugin !== "object") {
        return null;
    }

    let resolvedDefinition = definition != null ? definition : resolvePluginDefinitionDescriptor(plugin);
    let acceptedDescriptors = resolvedDefinition != null
        ? resolveAcceptedMessageDescriptors(resolvedDefinition)
        : resolveDeclaredTransport(plugin, "accept");
    let subscribedDescriptors = resolvedDefinition != null
        ? resolveSubscribedMessageDescriptors(resolvedDefinition)
        : resolveDeclaredTransport(plugin, "subscribe");
    let publishedDescriptors = resolvedDefinition != null
        ? resolvePublishedMessageDescriptors(resolvedDefinition)
        : resolveDeclaredTransport(plugin, "publish");
    let profileDescriptor = createVisualRuntimeProfileDescriptor(resolvedDefinition, {
        runtimeProfile: resolveRuntimeProfile(plugin),
        configuredProfile: resolveDefinitionRuntimeProfileInput(resolvedDefinition)
    });
    let handlerCoverage = createTransportHandlerCoverage(plugin, acceptedDescriptors, subscribedDescriptors);

    return {
        pluginId: pluginId || resolvePluginId(plugin),
        instanceId: instanceId || resolveInstanceId(plugin),
        room: resolveRuntimeRoom(plugin, resolvedDefinition),
        pluginType: pluginType || resolvePluginType(plugin),
        runtimeState: runtimeState || resolveRuntimeState(plugin) || PLUGIN_RUNTIME_STATES.ACTIVE,
        ready: ready != null ? ready : resolveReady(plugin),
        transport: {
            accept: getMessageNames(acceptedDescriptors),
            subscribe: getMessageNames(subscribedDescriptors),
            publish: getMessageNames(publishedDescriptors)
        },
        transportDescriptors: {
            accept: cloneValue(acceptedDescriptors),
            subscribe: cloneValue(subscribedDescriptors),
            publish: cloneValue(publishedDescriptors)
        },
        transportHandlerCoverage: handlerCoverage,
        capabilities: resolveDeclaredCapabilityDescriptors(plugin, resolvedDefinition),
        requirements: resolveRequirementDescriptors(resolvedDefinition),
        lifecycle: {
            profile: profileDescriptor.profile,
            defaultProfile: profileDescriptor.defaultProfile,
            supportedProfiles: profileDescriptor.supportedProfiles,
            acceptingMessages: typeof acceptingMessages === "boolean" ? acceptingMessages : null,
            subscriptionsEnabled: typeof subscriptionsEnabled === "boolean" ? subscriptionsEnabled : null
        }
    };
}
