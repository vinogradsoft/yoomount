import {resolvePluginInstanceId} from "./PluginInstanceIdentity";
import {
    normalizeTransportMessageDescriptors,
} from "./TransportMessageDescriptor";
import {
    resolveAcceptedMessageDescriptors,
    resolvePublishedMessageDescriptors,
    resolveSubscribedMessageDescriptors
} from "./PluginDefinitionDescriptor";
import {createVisualRuntimeProfileDescriptor} from "./VisualRuntimeProfile";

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

function resolvePluginId(plugin) {
    if (plugin == null || typeof plugin.getName !== "function") {
        return null;
    }

    let pluginId = plugin.getName();
    return typeof pluginId === "string" && pluginId.length > 0
        ? pluginId
        : null;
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

function resolveDefinitionDescriptor(plugin) {
    if (plugin == null || typeof plugin !== "object") {
        return null;
    }

    if (typeof plugin.getDefinitionDescriptor === "function") {
        let definition = plugin.getDefinitionDescriptor();
        return definition != null && typeof definition === "object"
            ? definition
            : null;
    }

    return plugin.definitionDescriptor != null && typeof plugin.definitionDescriptor === "object"
        ? plugin.definitionDescriptor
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

    let resolvedDefinition = definition != null ? definition : resolveDefinitionDescriptor(plugin);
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

    return {
        pluginId: pluginId || resolvePluginId(plugin),
        instanceId: instanceId || resolveInstanceId(plugin),
        pluginType: pluginType || resolvePluginType(plugin),
        runtimeState: runtimeState || resolveRuntimeState(plugin) || PLUGIN_RUNTIME_STATES.ACTIVE,
        ready: ready != null ? ready : resolveReady(plugin),
        transport: {
            accept: getMessageNames(acceptedDescriptors),
            subscribe: getMessageNames(subscribedDescriptors),
            publish: getMessageNames(publishedDescriptors)
        },
        lifecycle: {
            profile: profileDescriptor.profile,
            defaultProfile: profileDescriptor.defaultProfile,
            supportedProfiles: profileDescriptor.supportedProfiles,
            acceptingMessages: typeof acceptingMessages === "boolean" ? acceptingMessages : null,
            subscriptionsEnabled: typeof subscriptionsEnabled === "boolean" ? subscriptionsEnabled : null
        }
    };
}
