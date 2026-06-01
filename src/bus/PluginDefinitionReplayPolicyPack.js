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
    LIST_MOVE_ITEM,
    LIST_SELECT_ITEM,
    LIST_UPDATE_ITEM
} from "../components/ListIntentNames";
import {
    HTML_SURFACE_PATCH_NODE_ATTRIBUTES
} from "../components/HtmlSurfaceIntentNames";
import {
    normalizeHtmlSurfaceAttributePatch
} from "../components/HtmlSurfaceModel";
import {
    MODAL_DIALOG_CLOSE,
    MODAL_DIALOG_OPEN,
    MODAL_DIALOG_SELECT_CONTENT,
    MODAL_DIALOG_SET_CONTENT,
    MODAL_DIALOG_TRIGGER_ACTION
} from "../components/ModalDialogIntentNames";
import {
    TREE_SELECT_NODE,
    TREE_TOGGLE_NODE,
    TREE_UPDATE_NODE
} from "../components/TreeIntentNames";
import {
    PALETTES_MOVE_SLOT,
    PALETTES_RESIZE_PANEL,
    PALETTES_RESIZE_SLOT,
    PALETTES_SELECT_SLOT,
    PALETTES_SET_SIZE_MODE,
    PALETTES_TRANSFER_SLOT,
    PALETTES_TOGGLE_SLOT_SELECTION
} from "../components/PalettesIntentNames";
import {
    SPLIT_PANE_INSERT_PANE,
    SPLIT_PANE_REMOVE_PANE,
    SPLIT_PANE_RESIZE,
    SPLIT_PANE_SET_ORIENTATION
} from "../components/SplitPaneIntentNames";
import {
    TABLE_SELECT_CELL,
    TABLE_UPDATE_CELL
} from "../components/TableIntentNames";
import {
    TABBED_PANE_CLOSE_TAB,
    TABBED_PANE_MOVE_TAB,
    TABBED_PANE_SELECT_TAB,
    TABBED_PANE_UPDATE_TAB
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
        if (flagName === "recordable"
            && descriptor != null
            && descriptor[flagName] === true
            && typeof descriptor.family === "string"
            && descriptor.family.length > 0
            && !next.recordableFamilies.includes(descriptor.family)) {
            next.recordableFamilies.push(descriptor.family);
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

function validatePalettesTransferSlotCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, PALETTES_TRANSFER_SLOT);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    if (hasOwn(meta, "sourceTarget") || hasOwn(meta, "index") || hasOwn(meta, "fromIndex")) {
        return `${PALETTES_TRANSFER_SLOT} replay metadata must use source(pluginId+instanceId)+slotId+toIndex`;
    }

    return isPlainObject(meta.source)
        && typeof meta.source.pluginId === "string"
        && typeof meta.source.instanceId === "string"
        && typeof meta.slotId === "string"
        && Number.isInteger(meta.toIndex)
        ? null
        : `${PALETTES_TRANSFER_SLOT} replay metadata must use source(pluginId+instanceId)+slotId+toIndex`;
}

function validatePalettesSlotIdCommand(item = null, commandName = "Palettes slot command") {
    let metaError = validateMetaOnlyCommand(item, commandName);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return typeof meta.slotId === "string"
        ? null
        : `${commandName} replay metadata must use slotId`;
}

function validatePalettesSetSizeModeCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, PALETTES_SET_SIZE_MODE);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return typeof meta.sizeMode === "string"
        ? null
        : `${PALETTES_SET_SIZE_MODE} replay metadata must use sizeMode`;
}

function validatePalettesResizeSlotCommand(item = null) {
    let slotError = validatePalettesSlotIdCommand(item, PALETTES_RESIZE_SLOT);
    if (slotError != null) {
        return slotError;
    }

    let meta = resolveReplayItemMeta(item);
    return hasOwn(meta, "heightPx")
        ? null
        : `${PALETTES_RESIZE_SLOT} replay metadata must use heightPx`;
}

function validatePalettesResizePanelCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, PALETTES_RESIZE_PANEL);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return hasOwn(meta, "widthPx")
        ? null
        : `${PALETTES_RESIZE_PANEL} replay metadata must use widthPx`;
}

function hasTabbedPaneContextReference(meta = null) {
    return meta != null && (
        typeof meta.contextId === "string" ||
        typeof meta.tabId === "string" ||
        typeof meta.id === "string" ||
        Number.isInteger(meta.index)
    );
}

function validateTabbedPaneContextCommand(item = null, commandName = "TabbedPane context command") {
    let metaError = validateMetaOnlyCommand(item, commandName);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return hasTabbedPaneContextReference(meta)
        ? null
        : `${commandName} replay metadata must use context reference`;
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

function validateTabbedPaneUpdateTabCommand(item = null) {
    let contextError = validateTabbedPaneContextCommand(item, TABBED_PANE_UPDATE_TAB);
    if (contextError != null) {
        return contextError;
    }

    let meta = resolveReplayItemMeta(item);
    return isPlainObject(meta.patch)
        ? null
        : `${TABBED_PANE_UPDATE_TAB} replay metadata must use patch`;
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

function validateListSelectItemCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, LIST_SELECT_ITEM);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return typeof meta.itemId === "string"
        ? null
        : `${LIST_SELECT_ITEM} replay metadata must use itemId`;
}

function validateListMoveItemCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, LIST_MOVE_ITEM);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return typeof meta.sourceItemId === "string" && typeof meta.targetItemId === "string"
        ? null
        : `${LIST_MOVE_ITEM} replay metadata must use sourceItemId+targetItemId`;
}

function validateListUpdateItemCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, LIST_UPDATE_ITEM);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    if (typeof meta.itemId !== "string" || !isPlainObject(meta.patch)) {
        return `${LIST_UPDATE_ITEM} replay metadata must use itemId+patch`;
    }
    return hasOwn(meta.patch, "id")
        ? `${LIST_UPDATE_ITEM} replay patch must not change item id`
        : null;
}

function validateTreeNodeIdCommand(item = null, commandName = "Tree node command") {
    let metaError = validateMetaOnlyCommand(item, commandName);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return typeof meta.nodeId === "string"
        ? null
        : `${commandName} replay metadata must use nodeId`;
}

function validateTreeUpdateNodeCommand(item = null) {
    let nodeError = validateTreeNodeIdCommand(item, TREE_UPDATE_NODE);
    if (nodeError != null) {
        return nodeError;
    }

    let meta = resolveReplayItemMeta(item);
    if (!isPlainObject(meta.patch)) {
        return `${TREE_UPDATE_NODE} replay metadata must use nodeId+patch`;
    }
    return hasOwn(meta.patch, "id")
        ? `${TREE_UPDATE_NODE} replay patch must not change node id`
        : null;
}

function validateTableCellCommand(item = null, commandName = "Table cell command") {
    let metaError = validateMetaOnlyCommand(item, commandName);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return typeof meta.rowId === "string" && typeof meta.columnId === "string"
        ? null
        : `${commandName} replay metadata must use rowId+columnId`;
}

function validateTableUpdateCellCommand(item = null) {
    let cellError = validateTableCellCommand(item, TABLE_UPDATE_CELL);
    if (cellError != null) {
        return cellError;
    }

    let meta = resolveReplayItemMeta(item);
    return hasOwn(meta, "value")
        ? null
        : `${TABLE_UPDATE_CELL} replay metadata must use rowId+columnId+value`;
}

function validateHtmlSurfacePatchNodeAttributesCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, HTML_SURFACE_PATCH_NODE_ATTRIBUTES);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return typeof meta.nodeId === "string" && normalizeHtmlSurfaceAttributePatch(meta.patch) != null
        ? null
        : `${HTML_SURFACE_PATCH_NODE_ATTRIBUTES} replay metadata must use nodeId+patch`;
}

function validateModalDialogMetaOnlyCommand(item = null, commandName = "ModalDialog command") {
    return validateMetaOnlyCommand(item, commandName);
}

function validateModalDialogSelectContentCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, MODAL_DIALOG_SELECT_CONTENT);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return typeof meta.contentId === "string"
        ? null
        : `${MODAL_DIALOG_SELECT_CONTENT} replay metadata must use contentId`;
}

function validateModalDialogTriggerActionCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, MODAL_DIALOG_TRIGGER_ACTION);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return typeof meta.actionId === "string"
        ? null
        : `${MODAL_DIALOG_TRIGGER_ACTION} replay metadata must use actionId`;
}

function validateSplitPaneResizeCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, SPLIT_PANE_RESIZE);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    let paneSizes = meta != null ? meta.paneSizes : null;
    let validPaneSizes = Array.isArray(paneSizes)
        && paneSizes.length > 0
        && paneSizes.every((entry) => {
            return entry != null
                && typeof entry === "object"
                && !Array.isArray(entry)
                && typeof entry.paneId === "string"
                && typeof entry.sizePx === "number"
                && Number.isFinite(entry.sizePx);
        });
    return validPaneSizes
        ? null
        : `${SPLIT_PANE_RESIZE} replay metadata must use paneSizes`;
}

function validateSplitPaneInsertPaneCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, SPLIT_PANE_INSERT_PANE);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    let pane = meta != null ? meta.pane : null;
    let validPane = isPlainObject(pane)
        && typeof pane.id === "string"
        && (!hasOwn(pane, "sizePx") || (typeof pane.sizePx === "number" && Number.isFinite(pane.sizePx)))
        && (!hasOwn(pane, "minSizePx") || (typeof pane.minSizePx === "number" && Number.isFinite(pane.minSizePx)))
        && (!hasOwn(pane, "maxSizePx") || (typeof pane.maxSizePx === "number" && Number.isFinite(pane.maxSizePx)));
    let validIndex = !hasOwn(meta, "index") || Number.isInteger(meta.index);
    return validPane && validIndex
        ? null
        : `${SPLIT_PANE_INSERT_PANE} replay metadata must use pane{id,sizePx,minSizePx,maxSizePx}+optional index`;
}

function validateSplitPaneRemovePaneCommand(item = null) {
    let metaError = validateMetaOnlyCommand(item, SPLIT_PANE_REMOVE_PANE);
    if (metaError != null) {
        return metaError;
    }

    let meta = resolveReplayItemMeta(item);
    return typeof meta.paneId === "string"
        ? null
        : `${SPLIT_PANE_REMOVE_PANE} replay metadata must use paneId`;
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
    [LIST_SELECT_ITEM]: validateListSelectItemCommand,
    [LIST_MOVE_ITEM]: validateListMoveItemCommand,
    [LIST_UPDATE_ITEM]: validateListUpdateItemCommand,
    [TREE_SELECT_NODE]: (item) => validateTreeNodeIdCommand(item, TREE_SELECT_NODE),
    [TREE_TOGGLE_NODE]: (item) => validateTreeNodeIdCommand(item, TREE_TOGGLE_NODE),
    [TREE_UPDATE_NODE]: validateTreeUpdateNodeCommand,
    [TABLE_SELECT_CELL]: (item) => validateTableCellCommand(item, TABLE_SELECT_CELL),
    [TABLE_UPDATE_CELL]: validateTableUpdateCellCommand,
    [HTML_SURFACE_PATCH_NODE_ATTRIBUTES]: validateHtmlSurfacePatchNodeAttributesCommand,
    [MODAL_DIALOG_OPEN]: (item) => validateModalDialogMetaOnlyCommand(item, MODAL_DIALOG_OPEN),
    [MODAL_DIALOG_CLOSE]: (item) => validateModalDialogMetaOnlyCommand(item, MODAL_DIALOG_CLOSE),
    [MODAL_DIALOG_SET_CONTENT]: (item) => validateModalDialogMetaOnlyCommand(item, MODAL_DIALOG_SET_CONTENT),
    [MODAL_DIALOG_SELECT_CONTENT]: validateModalDialogSelectContentCommand,
    [MODAL_DIALOG_TRIGGER_ACTION]: validateModalDialogTriggerActionCommand,
    [PALETTES_MOVE_SLOT]: validatePalettesMoveSlotCommand,
    [PALETTES_TRANSFER_SLOT]: validatePalettesTransferSlotCommand,
    [PALETTES_SELECT_SLOT]: (item) => validatePalettesSlotIdCommand(item, PALETTES_SELECT_SLOT),
    [PALETTES_TOGGLE_SLOT_SELECTION]: (item) => validatePalettesSlotIdCommand(item, PALETTES_TOGGLE_SLOT_SELECTION),
    [PALETTES_SET_SIZE_MODE]: validatePalettesSetSizeModeCommand,
    [PALETTES_RESIZE_SLOT]: validatePalettesResizeSlotCommand,
    [PALETTES_RESIZE_PANEL]: validatePalettesResizePanelCommand,
    [SPLIT_PANE_RESIZE]: validateSplitPaneResizeCommand,
    [SPLIT_PANE_SET_ORIENTATION]: validateSplitPaneSetOrientationCommand,
    [SPLIT_PANE_INSERT_PANE]: validateSplitPaneInsertPaneCommand,
    [SPLIT_PANE_REMOVE_PANE]: validateSplitPaneRemovePaneCommand,
    [TABBED_PANE_SELECT_TAB]: (item) => validateTabbedPaneContextCommand(item, TABBED_PANE_SELECT_TAB),
    [TABBED_PANE_CLOSE_TAB]: (item) => validateTabbedPaneContextCommand(item, TABBED_PANE_CLOSE_TAB),
    [TABBED_PANE_MOVE_TAB]: validateTabbedPaneMoveTabCommand,
    [TABBED_PANE_UPDATE_TAB]: validateTabbedPaneUpdateTabCommand,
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
