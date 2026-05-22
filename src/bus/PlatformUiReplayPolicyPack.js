import {
    BUS_MESSAGE_FAMILIES,
    BUS_RECORDABLE_FAMILY_PROFILES,
    getBusRecordableProfileFamilies
} from "./BusRecordableFamilyPolicy";
import {
    INSTRUMENTS_TOGGLE_PLUGIN,
    PALETTES_TOGGLE_PLUGIN
} from "./PlatformUiMessageNames";

export const PLATFORM_UI_PLACEMENT_MACRO_ALLOWLIST = Object.freeze([
    PALETTES_TOGGLE_PLUGIN,
    INSTRUMENTS_TOGGLE_PLUGIN
]);

export const PLATFORM_UI_MACRO_RECORDABLE_FAMILIES = Object.freeze([
    ...getBusRecordableProfileFamilies(BUS_RECORDABLE_FAMILY_PROFILES.SEMANTIC_COMMANDS),
    BUS_MESSAGE_FAMILIES.PLATFORM_UI
]);

function cloneStringArray(values = []) {
    return Array.isArray(values) ? values.slice() : [];
}

export const PLATFORM_UI_REPLAY_POLICY_PACK = Object.freeze({
    id: "platform-ui-placement",

    getDefaultMacroRecordAllowlist() {
        return cloneStringArray(PLATFORM_UI_PLACEMENT_MACRO_ALLOWLIST);
    },

    getDefaultMacroReplayAllowlist() {
        return cloneStringArray(PLATFORM_UI_PLACEMENT_MACRO_ALLOWLIST);
    },

    getRecorderPolicyConfig() {
        return {
            allow: cloneStringArray(PLATFORM_UI_PLACEMENT_MACRO_ALLOWLIST),
            recordableFamilies: cloneStringArray(PLATFORM_UI_MACRO_RECORDABLE_FAMILIES)
        };
    },

    getReplayPolicyConfig() {
        return {
            allow: cloneStringArray(PLATFORM_UI_PLACEMENT_MACRO_ALLOWLIST)
        };
    }
});

export default PLATFORM_UI_REPLAY_POLICY_PACK;
