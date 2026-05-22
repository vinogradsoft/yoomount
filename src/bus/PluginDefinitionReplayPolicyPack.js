import {
    resolveAcceptedMessageDescriptors,
    resolvePublishedMessageDescriptors,
    resolveSubscribedMessageDescriptors
} from "./PluginDefinitionDescriptor";
import {
    mergeReplayPolicyConfig,
    normalizeReplayPolicyConfig
} from "./ReplayPolicyConfig";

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

function resolveDefinitions(context = {}) {
    let bus = context != null ? context.bus : null;
    let registry = bus != null && typeof bus.getPluginDefinitionRegistry === "function"
        ? bus.getPluginDefinitionRegistry()
        : null;

    return registry != null && typeof registry.getDefinitions === "function"
        ? registry.getDefinitions()
        : [];
}

function addDescriptorFlags(policy, descriptors = {}, flagName = "") {
    let next = normalizeReplayPolicyConfig(policy);
    let names = descriptors != null && typeof descriptors === "object"
        ? Object.getOwnPropertyNames(descriptors)
        : [];

    for (let i = 0; i < names.length; i++) {
        let descriptor = descriptors[names[i]];
        if (descriptor != null && descriptor[flagName] === true && !next.allow.includes(names[i])) {
            next.allow.push(names[i]);
        }
    }

    return next;
}

function collectDefinitionPolicy(definition = null, flagName = "") {
    let policy = normalizeReplayPolicyConfig();

    policy = addDescriptorFlags(policy, resolveAcceptedMessageDescriptors(definition), flagName);
    policy = addDescriptorFlags(policy, resolvePublishedMessageDescriptors(definition), flagName);
    policy = addDescriptorFlags(policy, resolveSubscribedMessageDescriptors(definition), flagName);

    return policy;
}

function collectPolicy(context = {}, flagName = "") {
    let definitions = resolveDefinitions(context);
    let policy = null;

    for (let i = 0; i < definitions.length; i++) {
        policy = mergeReplayPolicyConfig(policy, collectDefinitionPolicy(definitions[i], flagName));
    }

    return normalizeReplayPolicyConfig(policy);
}

export const PLUGIN_DEFINITION_REPLAY_POLICY_PACK = Object.freeze({
    id: "runtime-plugin-definitions",

    getDefaultMacroRecordAllowlist(context = {}) {
        return collectPolicy(context, "recordable").allow;
    },

    getDefaultMacroReplayAllowlist(context = {}) {
        return collectPolicy(context, "replayable").allow;
    },

    getRecorderPolicyConfig(context = {}) {
        return cloneValue(collectPolicy(context, "recordable"));
    },

    getReplayPolicyConfig(context = {}) {
        return cloneValue(collectPolicy(context, "replayable"));
    }
});

export default PLUGIN_DEFINITION_REPLAY_POLICY_PACK;

