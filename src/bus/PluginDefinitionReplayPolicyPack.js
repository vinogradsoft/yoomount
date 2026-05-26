import {
    resolveAcceptedMessageDescriptors,
    resolvePublishedMessageDescriptors,
    resolveSubscribedMessageDescriptors
} from "./PluginDefinitionDescriptor";
import {
    CREATE_MENU_ITEMS,
    REMOVE_MENU_ITEMS,
    UPDATE_MENU_ITEMS
} from "./PlatformUiMessageNames";
import {
    mergeReplayPolicyConfig,
    normalizeReplayPolicyConfig
} from "./ReplayPolicyConfig";
import {
    EDITOR_UNDO_CAPTURE_SNAPSHOT,
    EDITOR_UNDO_REDO,
    EDITOR_UNDO_UNDO
} from "../components/EditorUndoRuntimeIntentNames";
import {
    INSTRUMENTS_MOVE_ITEM,
    INSTRUMENTS_SELECT_ITEM
} from "../components/InstrumentsIntentNames";
import {
    PALETTES_MOVE_SLOT
} from "../components/PalettesIntentNames";
import {
    SPLIT_PANE_RESIZE,
    SPLIT_PANE_SET_ORIENTATION
} from "../components/SplitPaneIntentNames";
import {
    TABBED_PANE_MOVE_TAB
} from "../components/TabbedPaneIntentNames";
import {
    TASK_RUNTIME_CANCEL_TASK,
    TASK_RUNTIME_RUN_TASK
} from "../components/TaskRuntimeIntentNames";

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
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

function resolveReplayItemName(item = null) {
    if (item != null && typeof item.normalizedName === "string" && item.normalizedName.length > 0) {
        return item.normalizedName;
    }

    let body = resolveReplayItemBody(item);
    return body != null && typeof body.name === "string" && body.name.length > 0
        ? body.name
        : null;
}

function resolveReplayItemBody(item = null) {
    return item != null
        && item.raw != null
        && isPlainObject(item.raw.body)
        ? item.raw.body
        : null;
}

function resolveReplayItemMeta(item = null) {
    let body = resolveReplayItemBody(item);
    return body != null && isPlainObject(body.meta)
        ? body.meta
        : null;
}

function validateMetaOnlyCommand(item = null, commandName = "runtime command") {
    let body = resolveReplayItemBody(item);
    if (body != null && hasOwn(body, "payload")) {
        return `${commandName} replay metadata must use event.meta; event.payload is not supported`;
    }

    return resolveReplayItemMeta(item) == null
        ? `${commandName} replay metadata must use event.meta`
        : null;
}

function validateTaskRuntimeCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, "TaskRuntime command");
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    if (hasOwn(meta, "payload") || hasOwn(meta, "input")) {
        return "TaskRuntime command data must use meta.task; meta.payload/meta.input are not supported";
    }

    return isPlainObject(meta.task)
        ? null
        : "TaskRuntime command data must use meta.task";
}

function validateEditorUndoCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, "EditorUndoRuntime command");
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return hasOwn(meta, "payload") || hasOwn(meta, "input")
        ? "EditorUndoRuntime command data must use direct meta fields or meta.snapshot; meta.payload/meta.input are not supported"
        : null;
}

function validatePalettesMoveSlotCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, PALETTES_MOVE_SLOT);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    if (hasOwn(meta, "index") || hasOwn(meta, "fromIndex")) {
        return `${PALETTES_MOVE_SLOT} replay metadata must use sourceSlotId+targetSlotId or slotId+toIndex`;
    }

    let idMove = typeof meta.sourceSlotId === "string" && typeof meta.targetSlotId === "string";
    let indexMove = typeof meta.slotId === "string" && Number.isInteger(meta.toIndex);
    return idMove || indexMove
        ? null
        : `${PALETTES_MOVE_SLOT} replay metadata must use sourceSlotId+targetSlotId or slotId+toIndex`;
}

function hasTabbedPaneContextReference(meta = null) {
    return meta != null && (
        typeof meta.contextId === "string" ||
        typeof meta.tabId === "string" ||
        typeof meta.id === "string" ||
        Number.isInteger(meta.index)
    );
}

function validateTabbedPaneMoveTabCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, TABBED_PANE_MOVE_TAB);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    if (hasOwn(meta, "fromIndex")) {
        return `${TABBED_PANE_MOVE_TAB} replay metadata must use sourceTabId+targetTabId or context reference+toIndex`;
    }

    let idMove = typeof meta.sourceTabId === "string" && typeof meta.targetTabId === "string";
    let indexMove = Number.isInteger(meta.toIndex) && hasTabbedPaneContextReference(meta);
    return idMove || indexMove
        ? null
        : `${TABBED_PANE_MOVE_TAB} replay metadata must use sourceTabId+targetTabId or context reference+toIndex`;
}

function validateMenuMutationCommand(item = null) {
    return validateMetaOnlyCommand(item, "MenuBar mutation command");
}

function validateInstrumentsSelectItemCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, INSTRUMENTS_SELECT_ITEM);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return typeof meta.itemId === "string"
        ? null
        : `${INSTRUMENTS_SELECT_ITEM} replay metadata must use itemId`;
}

function validateInstrumentsMoveItemCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, INSTRUMENTS_MOVE_ITEM);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return typeof meta.sourceItemId === "string" && typeof meta.targetItemId === "string"
        ? null
        : `${INSTRUMENTS_MOVE_ITEM} replay metadata must use sourceItemId+targetItemId`;
}

function validateSplitPaneResizeCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, SPLIT_PANE_RESIZE);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return hasOwn(meta, "primarySizePx")
        ? null
        : `${SPLIT_PANE_RESIZE} replay metadata must use primarySizePx`;
}

function validateSplitPaneSetOrientationCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, SPLIT_PANE_SET_ORIENTATION);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return typeof meta.orientation === "string"
        ? null
        : `${SPLIT_PANE_SET_ORIENTATION} replay metadata must use orientation`;
}

const REPLAY_COMMAND_VALIDATORS = Object.freeze({
    [CREATE_MENU_ITEMS]: validateMenuMutationCommand,
    [UPDATE_MENU_ITEMS]: validateMenuMutationCommand,
    [REMOVE_MENU_ITEMS]: validateMenuMutationCommand,
    [EDITOR_UNDO_CAPTURE_SNAPSHOT]: validateEditorUndoCommand,
    [EDITOR_UNDO_UNDO]: validateEditorUndoCommand,
    [EDITOR_UNDO_REDO]: validateEditorUndoCommand,
    [INSTRUMENTS_SELECT_ITEM]: validateInstrumentsSelectItemCommand,
    [INSTRUMENTS_MOVE_ITEM]: validateInstrumentsMoveItemCommand,
    [PALETTES_MOVE_SLOT]: validatePalettesMoveSlotCommand,
    [SPLIT_PANE_RESIZE]: validateSplitPaneResizeCommand,
    [SPLIT_PANE_SET_ORIENTATION]: validateSplitPaneSetOrientationCommand,
    [TABBED_PANE_MOVE_TAB]: validateTabbedPaneMoveTabCommand,
    [TASK_RUNTIME_RUN_TASK]: validateTaskRuntimeCommand,
    [TASK_RUNTIME_CANCEL_TASK]: validateTaskRuntimeCommand
});

function createRuntimeCommandValidationSession() {
    return {
        validate(item) {
            let name = resolveReplayItemName(item);
            let validator = name != null ? REPLAY_COMMAND_VALIDATORS[name] : null;
            return typeof validator === "function"
                ? validator(item)
                : null;
        }
    };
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
    },

    createReplayValidationSession() {
        return createRuntimeCommandValidationSession();
    }
});

export default PLUGIN_DEFINITION_REPLAY_POLICY_PACK;
