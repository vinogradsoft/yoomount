import {
    createReplayContributionRegistry
} from "./ReplayContributionRegistry";
import WORKSPACE_REPLAY_POLICY_PACK, {
    DEFAULT_MACRO_RECORD_ALLOWLIST,
    WORKSPACE_SESSION_CLOSE_MACRO_ALLOWLIST,
    WORKSPACE_SESSION_DIRECT_CLOSE_MACRO_ALLOWLIST,
    WORKSPACE_SESSION_MACRO_ALLOWLIST
} from "./WorkspaceReplayPolicyPack";
import {
    ACTIVE_CONTEXT_ALIAS,
    LAST_OPENED_CONTEXT_ALIAS,
    OPEN_CONTEXT_ALIAS_PREFIX,
    WORKSPACE_REPLAY_CONTEXT_ALIASES
} from "./WorkspaceReplayAliases";
import {
    WORKSPACE_HOST_ROOM,
    WORKSPACE_INTENT_FAMILY,
    WORKSPACE_INTENT_MESSAGE_DESCRIPTORS
} from "../planning/WorkspacePlanningIntentNames";

export function createWorkspaceReplayContributionRegistry() {
    return createReplayContributionRegistry({
        policyPacks: [WORKSPACE_REPLAY_POLICY_PACK]
    });
}

export const WORKSPACE_REPLAY_PRESET = Object.freeze({
    id: "workspace",
    aliases: Object.freeze({
        active: ACTIVE_CONTEXT_ALIAS,
        lastOpened: LAST_OPENED_CONTEXT_ALIAS,
        openPrefix: OPEN_CONTEXT_ALIAS_PREFIX,
        all: WORKSPACE_REPLAY_CONTEXT_ALIASES
    }),
    macroRecordAllowlists: Object.freeze({
        default: DEFAULT_MACRO_RECORD_ALLOWLIST,
        session: WORKSPACE_SESSION_MACRO_ALLOWLIST,
        sessionClose: WORKSPACE_SESSION_CLOSE_MACRO_ALLOWLIST,
        sessionDirectClose: WORKSPACE_SESSION_DIRECT_CLOSE_MACRO_ALLOWLIST
    }),
    messageDescriptors: WORKSPACE_INTENT_MESSAGE_DESCRIPTORS,
    recorderDefaults: Object.freeze({
        allowFamilies: Object.freeze([WORKSPACE_INTENT_FAMILY]),
        allowRooms: Object.freeze([WORKSPACE_HOST_ROOM])
    }),
    replayDefaults: Object.freeze({
        allowFamilies: Object.freeze([WORKSPACE_INTENT_FAMILY]),
        allowRooms: Object.freeze([WORKSPACE_HOST_ROOM])
    }),
    policyPack: WORKSPACE_REPLAY_POLICY_PACK,
    createReplayContributionRegistry: createWorkspaceReplayContributionRegistry
});

export default WORKSPACE_REPLAY_PRESET;
