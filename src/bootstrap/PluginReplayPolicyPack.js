import {
    createEffectivePluginAssemblyDefinition,
    createPluginAssemblyEntryTarget
} from "./PluginAssemblyConfig";
import {
    resolveAcceptedMessageDescriptors,
    resolvePublishedMessageDescriptors,
    resolveSubscribedMessageDescriptors
} from "../bus/PluginDefinitionDescriptor";
import {
    mergeBusReplayRemapConfig,
    normalizeBusReplayRemapConfig
} from "../bus/BusReplayRemap";
import {
    mergeReplayPolicyConfig,
    normalizeReplayPolicyConfig
} from "../bus/ReplayPolicyConfig";

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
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

function resolveManifestReplay(definition = null) {
    let manifest = definition != null && isPlainObject(definition.manifest)
        ? definition.manifest
        : null;
    return manifest != null && isPlainObject(manifest.replay)
        ? manifest.replay
        : {};
}

function resolveReplayPolicySection(replay = {}, primaryKey = "", fallbackKey = "") {
    if (isPlainObject(replay[primaryKey])) {
        return replay[primaryKey];
    }
    if (fallbackKey.length > 0 && isPlainObject(replay[fallbackKey])) {
        return replay[fallbackKey];
    }
    return {};
}

function addDescriptorPolicy(policy, descriptors = {}, flagName = "") {
    let next = normalizeReplayPolicyConfig(policy);
    let names = Object.getOwnPropertyNames(descriptors);

    for (let i = 0; i < names.length; i++) {
        let name = names[i];
        let descriptor = descriptors[name];
        if (descriptor != null && descriptor[flagName] === true && !next.allow.includes(name)) {
            next.allow.push(name);
        }
    }

    return next;
}

function collectDefinitionReplayPolicy(definition = null, state) {
    let replay = resolveManifestReplay(definition);
    let recorderPolicy = normalizeReplayPolicyConfig(
        resolveReplayPolicySection(replay, "recorder", "record")
    );
    let replayPolicy = normalizeReplayPolicyConfig(
        resolveReplayPolicySection(replay, "replay", "playback")
    );

    recorderPolicy = addDescriptorPolicy(
        recorderPolicy,
        resolveAcceptedMessageDescriptors(definition),
        "recordable"
    );
    recorderPolicy = addDescriptorPolicy(
        recorderPolicy,
        resolvePublishedMessageDescriptors(definition),
        "recordable"
    );
    recorderPolicy = addDescriptorPolicy(
        recorderPolicy,
        resolveSubscribedMessageDescriptors(definition),
        "recordable"
    );

    replayPolicy = addDescriptorPolicy(
        replayPolicy,
        resolveAcceptedMessageDescriptors(definition),
        "replayable"
    );
    replayPolicy = addDescriptorPolicy(
        replayPolicy,
        resolvePublishedMessageDescriptors(definition),
        "replayable"
    );
    replayPolicy = addDescriptorPolicy(
        replayPolicy,
        resolveSubscribedMessageDescriptors(definition),
        "replayable"
    );

    state.recorderPolicy = mergeReplayPolicyConfig(state.recorderPolicy, recorderPolicy);
    state.replayPolicy = mergeReplayPolicyConfig(state.replayPolicy, replayPolicy);

    let replayRemap = replayPolicy != null && isPlainObject(resolveReplayPolicySection(replay, "replay", "playback").remap)
        ? resolveReplayPolicySection(replay, "replay", "playback").remap
        : null;
    if (replayRemap == null && isPlainObject(replay.remap)) {
        replayRemap = replay.remap;
    }
    state.remap = mergeBusReplayRemapConfig(state.remap, replayRemap);
}

function collectAssemblyDefinitions(pluginAssemblyConfig = null) {
    let catalog = pluginAssemblyConfig != null && pluginAssemblyConfig.catalog != null
        ? pluginAssemblyConfig.catalog
        : null;
    let assembly = Array.isArray(pluginAssemblyConfig != null ? pluginAssemblyConfig.assembly : null)
        ? pluginAssemblyConfig.assembly
        : [];
    let definitions = [];

    for (let i = 0; i < assembly.length; i++) {
        let entry = assembly[i];
        let target = createPluginAssemblyEntryTarget(entry);
        if (target == null || catalog == null || typeof catalog.getDefinition !== "function") {
            continue;
        }

        let definition = catalog.getDefinition(target.instanceId != null
            ? {
                pluginId: target.pluginId,
                instanceId: target.instanceId
            }
            : target.pluginId);
        let effectiveDefinition = createEffectivePluginAssemblyDefinition(definition, entry);
        if (effectiveDefinition != null) {
            definitions.push(effectiveDefinition);
        }
    }

    return definitions;
}

function hasPolicyValues(state) {
    return state.recorderPolicy.allow.length > 0 ||
        state.recorderPolicy.allowFamilies.length > 0 ||
        state.recorderPolicy.allowRooms.length > 0 ||
        state.recorderPolicy.excludeNames.length > 0 ||
        state.recorderPolicy.excludeFamilies.length > 0 ||
        state.recorderPolicy.excludeRooms.length > 0 ||
        state.recorderPolicy.recordableFamilies.length > 0 ||
        state.recorderPolicy.recordableProfile != null ||
        state.replayPolicy.allow.length > 0 ||
        state.replayPolicy.allowFamilies.length > 0 ||
        state.replayPolicy.allowRooms.length > 0 ||
        state.replayPolicy.excludeNames.length > 0 ||
        state.replayPolicy.excludeFamilies.length > 0 ||
        state.replayPolicy.excludeRooms.length > 0 ||
        state.replayPolicy.recordableFamilies.length > 0 ||
        state.replayPolicy.recordableProfile != null ||
        Object.getOwnPropertyNames(state.remap.contextIds).length > 0 ||
        Object.getOwnPropertyNames(state.remap.instanceIds).length > 0 ||
        state.remap.rules.length > 0;
}

export function createPluginReplayPolicyPack(pluginAssemblyConfig = null, {
    id = "plugins"
} = {}) {
    let state = {
        recorderPolicy: normalizeReplayPolicyConfig(),
        replayPolicy: normalizeReplayPolicyConfig(),
        remap: normalizeBusReplayRemapConfig()
    };
    let definitions = collectAssemblyDefinitions(pluginAssemblyConfig);

    for (let i = 0; i < definitions.length; i++) {
        collectDefinitionReplayPolicy(definitions[i], state);
    }

    state.remap = normalizeBusReplayRemapConfig(state.remap);

    if (!hasPolicyValues(state)) {
        return null;
    }

    return Object.freeze({
        id: id,

        getDefaultMacroRecordAllowlist() {
            return state.recorderPolicy.allow.slice();
        },

        getDefaultMacroReplayAllowlist() {
            return state.replayPolicy.allow.slice();
        },

        getRecorderPolicyConfig() {
            return cloneValue(state.recorderPolicy);
        },

        getReplayPolicyConfig() {
            return cloneValue(state.replayPolicy);
        },

        getReplayRemapConfig() {
            return cloneValue(state.remap);
        }
    });
}

export default createPluginReplayPolicyPack;

