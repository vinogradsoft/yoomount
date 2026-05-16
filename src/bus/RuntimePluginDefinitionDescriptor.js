import {normalizeTransportMessageDescriptors} from "./TransportMessageDescriptor";
import {
    normalizeSupportedVisualRuntimeProfiles,
    normalizeVisualRuntimeProfile
} from "./VisualRuntimeProfile";
import {
    resolvePluginId,
    resolvePluginInstanceName
} from "./PluginIdentity";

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

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function getMessageNames(map) {
    if (Array.isArray(map)) {
        return map.filter((value) => typeof value === "string" && value.length > 0);
    }

    if (map == null || typeof map !== "object") {
        return [];
    }

    return Object.getOwnPropertyNames(map).filter((value) => typeof value === "string" && value.length > 0);
}

function resolveDeclaredTransport(plugin, key) {
    if (plugin == null || typeof plugin.getTransportMessageDescriptors !== "function") {
        return null;
    }

    let transport = plugin.getTransportMessageDescriptors();
    return transport != null && typeof transport === "object" && transport[key] != null
        ? transport[key]
        : null;
}

function resolveTransportInput(plugin, key, legacyMethodName) {
    let declaredTransport = resolveDeclaredTransport(plugin, key);
    if (declaredTransport != null) {
        return declaredTransport;
    }
    return null;
}

function resolveSupportedRuntimeProfiles(plugin) {
    if (plugin == null || typeof plugin.getSupportedRuntimeProfiles !== "function") {
        return [];
    }

    return normalizeSupportedVisualRuntimeProfiles(plugin.getSupportedRuntimeProfiles());
}

function resolveDefaultRuntimeProfile(plugin, supportedProfiles = []) {
    if (plugin == null || typeof plugin.getDefaultRuntimeProfile !== "function") {
        return supportedProfiles.length > 0 ? supportedProfiles[0] : null;
    }

    let defaultProfile = normalizeVisualRuntimeProfile(plugin.getDefaultRuntimeProfile());
    if (defaultProfile != null && (supportedProfiles.length === 0 || supportedProfiles.includes(defaultProfile))) {
        return defaultProfile;
    }

    return supportedProfiles.length > 0 ? supportedProfiles[0] : null;
}

function resolveRuntimeRoom(plugin = null) {
    if (plugin == null || typeof plugin !== "object") {
        return null;
    }

    if (typeof plugin.getRuntimeRoom === "function") {
        let room = resolveString(plugin.getRuntimeRoom());
        if (room != null) {
            return room;
        }
    }

    return resolveString(plugin.runtimeRoom);
}

export function createRuntimePluginDefinitionDescriptor(plugin = null) {
    if (plugin == null || typeof plugin !== "object") {
        return null;
    }

    let pluginId = resolvePluginId(plugin);
    if (pluginId == null) {
        return null;
    }

    let pluginType = typeof plugin.getType === "function"
        ? resolveString(plugin.getType())
        : null;
    let acceptInput = resolveTransportInput(plugin, "accept", "getAcceptMessageMap");
    let publishInput = resolveTransportInput(plugin, "publish", "getSendMessageMap");
    let subscribeInput = resolveTransportInput(plugin, "subscribe", "getSubscribeMessageMap");
    let accept = acceptInput != null
        ? normalizeTransportMessageDescriptors(acceptInput, {
            applyDescriptor(descriptor) {
                return {
                    ...descriptor,
                    deferredPolicy: "buffer"
                };
            }
        })
        : {};
    let publish = publishInput != null
        ? normalizeTransportMessageDescriptors(publishInput)
        : {};
    let subscribe = subscribeInput != null
        ? normalizeTransportMessageDescriptors(subscribeInput)
        : {};
    let supportedProfiles = resolveSupportedRuntimeProfiles(plugin);
    let defaultProfile = resolveDefaultRuntimeProfile(plugin, supportedProfiles);
    let instanceName = resolvePluginInstanceName(plugin);
    let room = resolveRuntimeRoom(plugin);
    let capabilities = typeof plugin.getCapabilityDeclarations === "function"
        ? cloneValue(plugin.getCapabilityDeclarations() || [])
        : [];
    let runtime = {
        lazyLoad: false,
        deferredEndpointAllowed: false,
        supportedProfiles: cloneValue(supportedProfiles),
        defaultProfile: defaultProfile
    };
    if (instanceName != null) {
        runtime.instanceName = instanceName;
    }
    if (room != null) {
        runtime.room = room;
    }
    let registerMeta = {
        pluginId: pluginId,
        self: null
    };
    if (instanceName != null) {
        registerMeta.instanceName = instanceName;
    }
    return {
        pluginId: pluginId,
        manifest: {
            identity: {
                id: pluginId,
                version: "runtime",
                title: pluginId
            },
            runtime: {
                visual: pluginType === "visible",
                lazyLoad: false,
                deferredEndpointAllowed: false,
                singleton: false,
                supportedProfiles: cloneValue(supportedProfiles),
                defaultProfile: defaultProfile
            },
            transport: {
                accept: cloneValue(accept),
                publish: cloneValue(publish),
                subscribe: cloneValue(subscribe)
            },
            capabilities: capabilities,
            requires: {
                capabilities: [],
                optionalCapabilities: []
            },
            replay: {
                recordPolicy: {
                    includeFamilies: [],
                    excludeNames: []
                },
                replayPolicy: {
                    readinessChecks: [],
                    aliasGroups: []
                }
            },
            config: {
                schema: {},
                defaults: {}
            }
        },
        pluginType: pluginType,
        runtime: runtime,
        transport: {
            accept: accept,
            publish: publish,
            subscribe: subscribe
        },
        registerMeta: registerMeta
    };
}
