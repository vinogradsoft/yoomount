import {
    normalizeTransportMessageDescriptors,
    resolveTransportMessageScope,
    resolveTransportMessageNames,
    TRANSPORT_MESSAGE_SCOPES
} from "./TransportMessageDescriptor";
import {
    normalizeSupportedVisualRuntimeProfiles,
    normalizeVisualRuntimeProfile
} from "./VisualRuntimeProfile";

const DEFAULT_DEFERRED_POLICY = "buffer";
const DEFERRED_POLICIES = Object.freeze({
    BUFFER: "buffer",
    REJECT: "reject",
    DROP: "drop"
});
const DEFAULT_DEFERRED_OVERFLOW_POLICY = "drop-oldest";
const DEFERRED_OVERFLOW_POLICIES = Object.freeze({
    DROP_OLDEST: "drop-oldest",
    DROP_NEWEST: "drop-newest",
    REJECT: "reject"
});

function cloneDescriptorValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneDescriptorValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneDescriptorValue(value[key]);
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

function hasOwn(value, propertyName) {
    return Object.prototype.hasOwnProperty.call(value, propertyName);
}

function assertNoRegisterMetaIdentityAliases(registerMeta = null) {
    if (registerMeta == null || typeof registerMeta !== "object") {
        return;
    }

    if (hasOwn(registerMeta, "pluginId")
        || hasOwn(registerMeta, "instanceId")
        || hasOwn(registerMeta, "instanceName")) {
        throw new Error("Plugin definition registerMeta identity must be declared in target");
    }

    let target = registerMeta.target != null && typeof registerMeta.target === "object"
        ? registerMeta.target
        : null;
    if (target != null && hasOwn(target, "instanceName")) {
        throw new Error("Plugin definition registerMeta target instance identity must use instanceId");
    }
}

function assertDerivedInstanceIdMatchesRuntime(source = null, runtimeInstanceId = null, sourceName = "Plugin definition target") {
    let sourceInstanceId = resolveString(source != null ? source.instanceId : null);
    if (sourceInstanceId == null) {
        return;
    }

    if (runtimeInstanceId == null) {
        throw new Error(sourceName + " instance identity must be declared in runtime.instanceId");
    }

    if (sourceInstanceId !== runtimeInstanceId) {
        throw new Error(sourceName + " instance identity must match runtime.instanceId");
    }
}

function resolveDefinitionRuntime(definition = null) {
    return definition != null && typeof definition === "object"
        && definition.runtime != null && typeof definition.runtime === "object"
        ? definition.runtime
        : null;
}

function resolveDefinitionRuntimeInstanceId(definition = null) {
    let runtime = resolveDefinitionRuntime(definition);
    return resolveString(runtime != null ? runtime.instanceId : null);
}

function assertDefinitionIdentityContract(definition = null) {
    if (definition == null || typeof definition !== "object") {
        return;
    }

    let runtime = resolveDefinitionRuntime(definition);
    let runtimeInstanceId = resolveDefinitionRuntimeInstanceId(definition);

    if (runtime != null && hasOwn(runtime, "instanceName")) {
        throw new Error("Plugin definition runtime instance identity must use instanceId");
    }

    if (hasOwn(definition, "instanceId")) {
        throw new Error("Plugin definition instance identity must use runtime.instanceId");
    }

    if (hasOwn(definition, "instanceName")) {
        throw new Error("Plugin definition instance identity must use instanceId");
    }

    let target = definition.target != null && typeof definition.target === "object"
        ? definition.target
        : null;
    if (target != null && hasOwn(target, "instanceName")) {
        throw new Error("Plugin definition target instance identity must use instanceId");
    }
    assertDerivedInstanceIdMatchesRuntime(
        target,
        runtimeInstanceId,
        "Plugin definition target"
    );

    let registerMeta = definition.registerMeta != null && typeof definition.registerMeta === "object"
        ? definition.registerMeta
        : null;
    assertNoRegisterMetaIdentityAliases(registerMeta);
    assertDerivedInstanceIdMatchesRuntime(
        registerMeta != null && registerMeta.target != null && typeof registerMeta.target === "object"
            ? registerMeta.target
            : null,
        runtimeInstanceId,
        "Plugin definition registerMeta target"
    );
}

function resolveNonNegativeInteger(value) {
    return typeof value === "number" && Number.isFinite(value) && value >= 0
        ? Math.floor(value)
        : null;
}

function resolveDeferredPolicyValue(value) {
    let policy = resolveString(value);
    if (policy === DEFERRED_POLICIES.BUFFER
        || policy === DEFERRED_POLICIES.REJECT
        || policy === DEFERRED_POLICIES.DROP) {
        return policy;
    }

    return DEFAULT_DEFERRED_POLICY;
}

function resolveDeferredOverflowPolicyValue(value) {
    let policy = resolveString(value);
    if (policy === DEFERRED_OVERFLOW_POLICIES.DROP_OLDEST
        || policy === DEFERRED_OVERFLOW_POLICIES.DROP_NEWEST
        || policy === DEFERRED_OVERFLOW_POLICIES.REJECT) {
        return policy;
    }

    return DEFAULT_DEFERRED_OVERFLOW_POLICY;
}

function normalizeDeferredAcceptDescriptor(descriptor) {
    let normalized = {
        ...descriptor,
        deferredPolicy: resolveDeferredPolicyValue(descriptor.deferredPolicy)
    };
    let ttlMs = resolveNonNegativeInteger(descriptor.deferredTtlMs);
    if (ttlMs == null) {
        delete normalized.deferredTtlMs;
    } else {
        normalized.deferredTtlMs = ttlMs;
    }
    let bufferLimit = resolveNonNegativeInteger(descriptor.deferredBufferLimit);
    if (bufferLimit == null) {
        delete normalized.deferredBufferLimit;
        delete normalized.deferredOverflowPolicy;
    } else {
        normalized.deferredBufferLimit = bufferLimit;
        normalized.deferredOverflowPolicy = resolveDeferredOverflowPolicyValue(descriptor.deferredOverflowPolicy);
    }
    return normalized;
}

function applyDefaultRuntimeRoom(descriptor = {}, room = null) {
    let defaultRoom = resolveString(room);
    if (Object.prototype.hasOwnProperty.call(descriptor, "room")) {
        return descriptor;
    }

    if (resolveTransportMessageScope(descriptor) === TRANSPORT_MESSAGE_SCOPES.GLOBAL) {
        return descriptor;
    }

    if (defaultRoom == null) {
        return descriptor;
    }

    return {
        ...descriptor,
        room: defaultRoom
    };
}

function resolveManifest(pluginConfig) {
    let manifest = pluginConfig != null && pluginConfig.manifest != null && typeof pluginConfig.manifest === "object"
        ? pluginConfig.manifest
        : null;
    return manifest != null ? manifest : null;
}

function resolveTransportDescriptor(pluginConfig) {
    let manifest = resolveManifest(pluginConfig);
    if (manifest != null && manifest.transport != null && typeof manifest.transport === "object") {
        return manifest.transport;
    }

    let transport = pluginConfig != null && pluginConfig.transport != null && typeof pluginConfig.transport === "object"
        ? pluginConfig.transport
        : null;
    return transport != null ? transport : {};
}

function normalizeAcceptTransport(pluginConfig) {
    let transport = resolveTransportDescriptor(pluginConfig);
    let room = resolveRuntimeRoom(pluginConfig);
    return normalizeTransportMessageDescriptors(transport.accept, {
        applyDescriptor(descriptor) {
            return applyDefaultRuntimeRoom(normalizeDeferredAcceptDescriptor(descriptor), room);
        }
    });
}

function normalizePublishTransport(pluginConfig) {
    let transport = resolveTransportDescriptor(pluginConfig);
    return normalizeTransportMessageDescriptors(transport.publish, {
        applyDescriptor(descriptor) {
            return applyDefaultRuntimeRoom(descriptor, resolveRuntimeRoom(pluginConfig));
        }
    });
}

function normalizeSubscribeTransport(pluginConfig) {
    let transport = resolveTransportDescriptor(pluginConfig);
    let room = resolveRuntimeRoom(pluginConfig);
    return normalizeTransportMessageDescriptors(transport.subscribe, {
        defaultScope: TRANSPORT_MESSAGE_SCOPES.EXACT,
        applyDescriptor(descriptor) {
            return applyDefaultRuntimeRoom(descriptor, room);
        }
    });
}

function resolveMessageDescriptors(input = null, room = null) {
    return normalizeTransportMessageDescriptors(input, {
        applyDescriptor(descriptor) {
            return applyDefaultRuntimeRoom(descriptor, room);
        }
    });
}

function resolveSubscribeDescriptors(input = null, room = null) {
    return normalizeTransportMessageDescriptors(input, {
        defaultScope: TRANSPORT_MESSAGE_SCOPES.EXACT,
        applyDescriptor(descriptor) {
            return applyDefaultRuntimeRoom(descriptor, room);
        }
    });
}

function resolveMessageNames(input = null) {
    return resolveTransportMessageNames(input);
}

function resolveAcceptDescriptors(input = null, room = null) {
    return normalizeTransportMessageDescriptors(input, {
        applyDescriptor(descriptor) {
            return applyDefaultRuntimeRoom(normalizeDeferredAcceptDescriptor(descriptor), room);
        }
    });
}

function normalizeAcceptedDefinitionTransport(definition = null) {
    if (definition == null || definition.transport == null) {
        return {};
    }

    return resolveAcceptDescriptors(definition.transport.accept, resolveRuntimeRoom(definition));
}

function normalizePublishedDefinitionTransport(definition = null) {
    if (definition == null || definition.transport == null) {
        return {};
    }

    return resolveMessageDescriptors(definition.transport.publish, resolveRuntimeRoom(definition));
}

function normalizeSubscribedDefinitionTransport(definition = null) {
    if (definition == null || definition.transport == null) {
        return {};
    }

    return resolveSubscribeDescriptors(definition.transport.subscribe, resolveRuntimeRoom(definition));
}

function resolveAcceptedNames(definition = null) {
    return resolveMessageNames(normalizeAcceptedDefinitionTransport(definition));
}

function resolvePublishedNames(definition = null) {
    return resolveMessageNames(normalizePublishedDefinitionTransport(definition));
}

function resolveSubscribedNames(definition = null) {
    return resolveMessageNames(normalizeSubscribedDefinitionTransport(definition));
}

function resolveLazyLoad(pluginConfig) {
    let manifest = resolveManifest(pluginConfig);
    if (manifest != null && manifest.runtime != null && manifest.runtime.lazyLoad === true) {
        return true;
    }

    if (pluginConfig != null && pluginConfig.runtime != null && pluginConfig.runtime.lazyLoad === true) {
        return true;
    }

    return false;
}

function resolveDeferredEndpointAllowed(pluginConfig, lazyLoad, acceptNames, subscribeNames = []) {
    if (pluginConfig != null && pluginConfig.runtime != null && typeof pluginConfig.runtime.deferredEndpointAllowed === "boolean") {
        return pluginConfig.runtime.deferredEndpointAllowed;
    }

    return lazyLoad && (acceptNames.length > 0 || subscribeNames.length > 0);
}

function resolveSupportedRuntimeProfiles(pluginConfig) {
    let manifest = resolveManifest(pluginConfig);
    let runtime = manifest != null && manifest.runtime != null && typeof manifest.runtime === "object"
        ? manifest.runtime
        : pluginConfig != null && pluginConfig.runtime != null && typeof pluginConfig.runtime === "object"
            ? pluginConfig.runtime
            : null;
    return normalizeSupportedVisualRuntimeProfiles(runtime != null ? runtime.supportedProfiles : null);
}

function resolveDefaultRuntimeProfile(pluginConfig, supportedProfiles = []) {
    let manifest = resolveManifest(pluginConfig);
    let runtime = manifest != null && manifest.runtime != null && typeof manifest.runtime === "object"
        ? manifest.runtime
        : pluginConfig != null && pluginConfig.runtime != null && typeof pluginConfig.runtime === "object"
            ? pluginConfig.runtime
            : null;
    let defaultProfile = normalizeVisualRuntimeProfile(runtime != null ? runtime.defaultProfile : null);
    if (defaultProfile != null && (supportedProfiles.length === 0 || supportedProfiles.includes(defaultProfile))) {
        return defaultProfile;
    }

    return supportedProfiles.length > 0 ? supportedProfiles[0] : null;
}

function resolveRuntimeDescriptor(pluginConfig) {
    let manifest = resolveManifest(pluginConfig);
    if (manifest != null && manifest.runtime != null && typeof manifest.runtime === "object") {
        return manifest.runtime;
    }

    return pluginConfig != null && pluginConfig.runtime != null && typeof pluginConfig.runtime === "object"
        ? pluginConfig.runtime
        : {};
}

function resolveRuntimeRoom(pluginConfig) {
    let runtime = resolveRuntimeDescriptor(pluginConfig);
    return resolveString(runtime != null ? runtime.room : null);
}

function resolveInlineRuntimeRoom(pluginConfig) {
    let runtime = pluginConfig != null && pluginConfig.runtime != null && typeof pluginConfig.runtime === "object"
        ? pluginConfig.runtime
        : null;
    return resolveString(runtime != null ? runtime.room : null);
}

function normalizeRuntimeIdentity(runtime = null, instanceId = null) {
    let normalized = runtime != null && typeof runtime === "object"
        ? cloneDescriptorValue(runtime)
        : {};
    if (hasOwn(normalized, "instanceName")) {
        throw new Error("Plugin definition runtime instance identity must use instanceId");
    }
    let resolvedInstanceId = resolveString(instanceId)
        || resolveString(normalized.instanceId);

    if (resolvedInstanceId != null) {
        normalized.instanceId = resolvedInstanceId;
    } else {
        delete normalized.instanceId;
    }

    return normalized;
}

function normalizeRegisterMeta(registerMeta = null, pluginId = null, instanceId = null) {
    assertNoRegisterMetaIdentityAliases(registerMeta);
    let normalized = registerMeta != null && typeof registerMeta === "object"
        ? cloneDescriptorValue(registerMeta)
        : {};

    let currentTarget = normalized.target != null && typeof normalized.target === "object"
        ? cloneDescriptorValue(normalized.target)
        : {};
    normalized.target = {
        ...currentTarget,
        pluginId: pluginId,
        instanceId: instanceId
    };
    return normalized;
}

export function resolvePluginDefinitionInstanceId(input = null) {
    let definition = input != null && typeof input === "object" && input.meta != null
        ? input.meta
        : input;
    if (definition == null || typeof definition !== "object") {
        return null;
    }
    assertDefinitionIdentityContract(definition);

    return resolveDefinitionRuntimeInstanceId(definition);
}

export function resolvePluginDefinitionReferenceInstanceId(input = null) {
    let definition = input != null && typeof input === "object" && input.meta != null
        ? input.meta
        : input;
    if (definition == null || typeof definition !== "object") {
        return null;
    }

    let target = definition.target != null && typeof definition.target === "object"
        ? definition.target
        : null;
    if (target != null && hasOwn(target, "instanceName")) {
        throw new Error("Plugin definition reference instance identity must use instanceId");
    }

    let targetInstanceId = resolveString(target != null ? target.instanceId : null);
    if (targetInstanceId != null) {
        return targetInstanceId;
    }

    let ownInstanceId = resolveString(definition.instanceId);
    if (ownInstanceId != null) {
        return ownInstanceId;
    }

    if ((target != null && hasOwn(target, "instanceId")) || hasOwn(definition, "instanceId")) {
        return null;
    }

    return resolvePluginDefinitionInstanceId(definition);
}

export function createPluginDefinitionDescriptor(input = null) {
    if (input == null || typeof input !== "object") {
        return null;
    }

    if (input.pluginId != null && input.runtime != null && input.transport != null && input.registerMeta != null) {
        let transport = resolveTransportDescriptor(input);
        let runtimeRoom = resolveInlineRuntimeRoom(input);
        let pluginId = resolveString(input.pluginId);
        let instanceId = resolvePluginDefinitionInstanceId(input);
        let runtime = normalizeRuntimeIdentity(input.runtime, instanceId);
        return {
            pluginId: pluginId,
            manifest: input.manifest != null ? cloneDescriptorValue(input.manifest) : null,
            pluginType: resolveString(input.pluginType),
            runtime: {
                ...runtime,
                supportedProfiles: normalizeSupportedVisualRuntimeProfiles(runtime.supportedProfiles),
                defaultProfile: resolveDefaultRuntimeProfile(input, normalizeSupportedVisualRuntimeProfiles(runtime.supportedProfiles))
            },
            transport: {
                accept: resolveAcceptDescriptors(transport.accept, runtimeRoom),
                publish: resolveMessageDescriptors(transport.publish, runtimeRoom),
                subscribe: resolveSubscribeDescriptors(transport.subscribe, runtimeRoom)
            },
            registerMeta: normalizeRegisterMeta(input.registerMeta, pluginId, instanceId)
        };
    }

    let manifest = resolveManifest(input);
    let pluginId = resolveString(manifest != null && manifest.identity != null ? manifest.identity.id : null)
        || resolveString(input.pluginId);
    if (pluginId == null) {
        return null;
    }

    let accept = normalizeAcceptTransport(input);
    let publish = normalizePublishTransport(input);
    let subscribe = normalizeSubscribeTransport(input);
    let acceptNames = Object.getOwnPropertyNames(accept);
    let subscribeNames = Object.getOwnPropertyNames(subscribe);
    let lazyLoad = resolveLazyLoad(input);
    let deferredEndpointAllowed = resolveDeferredEndpointAllowed(input, lazyLoad, acceptNames, subscribeNames);
    let supportedProfiles = resolveSupportedRuntimeProfiles(input);
    let defaultProfile = resolveDefaultRuntimeProfile(input, supportedProfiles);
    let runtimeInput = resolveRuntimeDescriptor(input);
    let instanceId = resolvePluginDefinitionInstanceId(input);
    let pluginType = resolveString(input.pluginType)
        || (manifest != null && manifest.runtime != null && manifest.runtime.visual === true ? "visible" : null);
    let registerMeta = {
        target: {
            pluginId: pluginId,
            instanceId: instanceId
        },
        self: cloneDescriptorValue(input.self)
    };

    if (Object.prototype.hasOwnProperty.call(input, "dependency")) {
        registerMeta.dependency = cloneDescriptorValue(input.dependency);
    }

    if (Object.prototype.hasOwnProperty.call(input, "loader")) {
        registerMeta.loader = cloneDescriptorValue(input.loader);
    }

    return {
        pluginId: pluginId,
        manifest: manifest != null ? cloneDescriptorValue(manifest) : null,
        pluginType: pluginType,
        runtime: {
            ...normalizeRuntimeIdentity(runtimeInput, instanceId),
            lazyLoad: lazyLoad,
            deferredEndpointAllowed: deferredEndpointAllowed,
            supportedProfiles: supportedProfiles,
            defaultProfile: defaultProfile
        },
        transport: {
            accept: accept,
            publish: publish,
            subscribe: subscribe
        },
        registerMeta: registerMeta
    };
}

export function resolvePluginDefinitionDescriptor(plugin = null) {
    if (plugin == null || typeof plugin !== "object") {
        return null;
    }

    if (typeof plugin.getDefinitionDescriptor === "function") {
        let rawDefinition = plugin.getDefinitionDescriptor();
        if (rawDefinition != null && typeof rawDefinition === "object") {
            let definition = createPluginDefinitionDescriptor(rawDefinition);
            return definition != null ? definition : rawDefinition;
        }
    }

    if (plugin.definitionDescriptor != null && typeof plugin.definitionDescriptor === "object") {
        let definition = createPluginDefinitionDescriptor(plugin.definitionDescriptor);
        return definition != null ? definition : plugin.definitionDescriptor;
    }

    return null;
}

export function assignPluginDefinitionDescriptor(plugin = null, definition = null) {
    let descriptor = createPluginDefinitionDescriptor(definition);
    if (plugin == null || typeof plugin !== "object" || descriptor == null) {
        return null;
    }

    Object.defineProperty(plugin, "definitionDescriptor", {
        configurable: true,
        enumerable: false,
        writable: true,
        value: cloneDescriptorValue(descriptor)
    });

    if (typeof plugin.getDefinitionDescriptor !== "function") {
        Object.defineProperty(plugin, "getDefinitionDescriptor", {
            configurable: true,
            enumerable: false,
            writable: true,
            value() {
                return this.definitionDescriptor || null;
            }
        });
    }

    return plugin.definitionDescriptor;
}

export function resolveAcceptedMessageNames(definition = null) {
    return resolveAcceptedNames(definition);
}

export function resolveAcceptedMessageDescriptors(definition = null) {
    return normalizeAcceptedDefinitionTransport(definition);
}

export function resolvePublishedMessageNames(definition = null) {
    return resolvePublishedNames(definition);
}

export function resolvePublishedMessageDescriptors(definition = null) {
    return normalizePublishedDefinitionTransport(definition);
}

export function resolveSubscribedMessageNames(definition = null) {
    return resolveSubscribedNames(definition);
}

export function resolveSubscribedMessageDescriptors(definition = null) {
    return normalizeSubscribedDefinitionTransport(definition);
}

export function resolveDeferredPolicy(definition = null, messageName = null) {
    let descriptor = resolveDeferredMessageDescriptor(definition, messageName);
    return resolveDeferredPolicyValue(descriptor != null ? descriptor.deferredPolicy : null);
}

export function resolveDeferredMessageOptions(definition = null, messageName = null) {
    let descriptor = resolveDeferredMessageDescriptor(definition, messageName);
    return {
        policy: resolveDeferredPolicyValue(descriptor != null ? descriptor.deferredPolicy : null),
        ttlMs: descriptor != null && Object.prototype.hasOwnProperty.call(descriptor, "deferredTtlMs")
            ? resolveNonNegativeInteger(descriptor.deferredTtlMs)
            : null,
        bufferLimit: descriptor != null && Object.prototype.hasOwnProperty.call(descriptor, "deferredBufferLimit")
            ? resolveNonNegativeInteger(descriptor.deferredBufferLimit)
            : null,
        overflowPolicy: descriptor != null && Object.prototype.hasOwnProperty.call(descriptor, "deferredBufferLimit")
            ? resolveDeferredOverflowPolicyValue(descriptor.deferredOverflowPolicy)
            : null
    };
}

function resolveDeferredMessageDescriptor(definition = null, messageName = null) {
    let acceptDescriptors = normalizeAcceptedDefinitionTransport(definition);
    if (Object.prototype.hasOwnProperty.call(acceptDescriptors, messageName)) {
        return acceptDescriptors[messageName];
    }

    let subscribeDescriptors = normalizeSubscribedDefinitionTransport(definition);
    return Object.prototype.hasOwnProperty.call(subscribeDescriptors, messageName)
        ? subscribeDescriptors[messageName]
        : null;
}

export function supportsDeferredEndpoint(definition = null) {
    if (definition == null || definition.runtime == null) {
        return false;
    }

    return definition.runtime.lazyLoad === true
        && definition.runtime.deferredEndpointAllowed === true
        && (resolveAcceptedNames(definition).length > 0 || resolveSubscribedNames(definition).length > 0);
}
