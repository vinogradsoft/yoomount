// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import PLUGIN_DEFINITION_REPLAY_POLICY_PACK from "../../src/bus/PluginDefinitionReplayPolicyPack.js";
import PLATFORM_UI_REPLAY_POLICY_PACK from "../../src/bus/PlatformUiReplayPolicyPack.js";
import PluginDefinitionRegistry from "../../src/bus/PluginDefinitionRegistry.js";
import {createReplayContributionRegistry} from "../../src/bus/ReplayContributionRegistry.js";
import {
    createBusReplayPreflight,
    replayBusRecords
} from "../../src/bus/BusReplay.js";
import Bus from "../../src/bus/Bus.js";
import DomBoundExternalPlugin from "../../src/bus/DomBoundExternalPlugin.js";
import {createRuntimePluginDefinitionDescriptor} from "../../src/bus/RuntimePluginDefinitionDescriptor.js";
import {
    CREATE_MENU_ITEMS,
    EXTERNAL_PLUGIN_HOST_SHOW
} from "../../src/bus/PlatformUiMessageNames.js";
import ExternalPluginHost from "../../src/components/ExternalPluginHost.js";
import ExternalPluginHostTransportAdapter from "../../src/components/transport/ExternalPluginHostTransportAdapter.js";
import MenuBar from "../../src/components/MenuBar.js";
import MenuBarTransportAdapter from "../../src/components/transport/MenuBarTransportAdapter.js";
import Frame from "../../src/components/Frame.js";
import {
    FRAME_BEGIN_OPERATION_NOTICE,
    FRAME_CLEAR_OPERATION_NOTICES,
    FRAME_END_OPERATION_NOTICE
} from "../../src/components/FrameIntentNames.js";
import FrameTransportAdapter from "../../src/components/transport/FrameTransportAdapter.js";
import Instruments from "../../src/components/Instruments.js";
import {
    INSTRUMENTS_MOVE_ITEM,
    INSTRUMENTS_SELECT_ITEM
} from "../../src/components/InstrumentsIntentNames.js";
import InstrumentsTransportAdapter from "../../src/components/transport/InstrumentsTransportAdapter.js";
import List from "../../src/components/List.js";
import {
    LIST_MOVE_ITEM,
    LIST_SELECT_ITEM,
    LIST_UPDATE_ITEM
} from "../../src/components/ListIntentNames.js";
import ListTransportAdapter from "../../src/components/transport/ListTransportAdapter.js";
import HtmlSurface from "../../src/components/HtmlSurface.js";
import {
    HTML_SURFACE_CLEAR_SELECTION,
    HTML_SURFACE_PATCH_NODE_ATTRIBUTES,
    HTML_SURFACE_SELECT_NODE,
    HTML_SURFACE_SELECTION_CHANGED
} from "../../src/components/HtmlSurfaceIntentNames.js";
import HtmlSurfaceTransportAdapter from "../../src/components/transport/HtmlSurfaceTransportAdapter.js";
import ModalDialog from "../../src/components/ModalDialog.js";
import {
    MODAL_DIALOG_CLOSE,
    MODAL_DIALOG_OPEN,
    MODAL_DIALOG_SELECT_CONTENT,
    MODAL_DIALOG_SET_CONTENT,
    MODAL_DIALOG_TRIGGER_ACTION
} from "../../src/components/ModalDialogIntentNames.js";
import ModalDialogTransportAdapter from "../../src/components/transport/ModalDialogTransportAdapter.js";
import Tree from "../../src/components/Tree.js";
import {
    TREE_SELECT_NODE,
    TREE_TOGGLE_NODE,
    TREE_UPDATE_NODE
} from "../../src/components/TreeIntentNames.js";
import TreeTransportAdapter from "../../src/components/transport/TreeTransportAdapter.js";
import Table from "../../src/components/Table.js";
import {
    TABLE_SELECT_CELL,
    TABLE_UPDATE_CELL
} from "../../src/components/TableIntentNames.js";
import TableTransportAdapter from "../../src/components/transport/TableTransportAdapter.js";
import EditorUndoRuntime from "../../src/components/EditorUndoRuntime.js";
import {
    EDITOR_UNDO_CAPTURE_SNAPSHOT,
    EDITOR_UNDO_REDO,
    EDITOR_UNDO_SNAPSHOT_CAPTURED,
    EDITOR_UNDO_UNDO
} from "../../src/components/EditorUndoRuntimeIntentNames.js";
import TaskRuntime from "../../src/components/TaskRuntime.js";
import {
    TASK_RUNTIME_CANCEL_TASK,
    TASK_RUNTIME_RUN_TASK,
    TASK_RUNTIME_TASK_COMPLETED
} from "../../src/components/TaskRuntimeIntentNames.js";
import Palettes from "../../src/components/Palettes.js";
import {
    PALETTES_MOVE_SLOT,
    PALETTES_RESIZE_PANEL,
    PALETTES_RESIZE_SLOT,
    PALETTES_SELECT_SLOT,
    PALETTES_SET_SIZE_MODE,
    PALETTES_TRANSFER_SLOT,
    PALETTES_TOGGLE_SLOT_SELECTION
} from "../../src/components/PalettesIntentNames.js";
import PalettesTransportAdapter from "../../src/components/transport/PalettesTransportAdapter.js";
import Slot from "../../src/components/Slot.js";
import SplitPane from "../../src/components/SplitPane.js";
import {
    SPLIT_PANE_INSERT_PANE,
    SPLIT_PANE_REMOVE_PANE,
    SPLIT_PANE_RESIZE,
    SPLIT_PANE_SET_ORIENTATION
} from "../../src/components/SplitPaneIntentNames.js";
import SplitPaneTransportAdapter from "../../src/components/transport/SplitPaneTransportAdapter.js";
import TabbedPane from "../../src/components/TabbedPane.js";
import TabbedPaneTransportAdapter from "../../src/components/transport/TabbedPaneTransportAdapter.js";
import {
    TABBED_PANE_ACTIVE_CONTEXT_CHANGED,
    TABBED_PANE_CLOSE_TAB,
    TABBED_PANE_MOVE_TAB,
    TABBED_PANE_SELECT_TAB,
    TABBED_PANE_UPDATE_TAB
} from "../../src/components/TabbedPaneIntentNames.js";

function createSlot(slotId) {
    let slot = new Slot();
    slot.setId(slotId);
    return slot;
}

function createRuntimeBusWithPolicyPacks(policyPacks) {
    let bus = new Bus();
    let replayContributionRegistry = createReplayContributionRegistry({
        policyPacks: policyPacks
    });

    bus.setReplayContributionRegistry(replayContributionRegistry);
    bus.setRecorderConfig({
        enabled: true,
        mode: "macro-record",
        phases: ["send"],
        max: 100
    });
    bus.setReplayConfig({
        delayMs: 0
    });

    return bus;
}

function createRuntimeBusWithDefinitionPolicy() {
    return createRuntimeBusWithPolicyPacks([PLUGIN_DEFINITION_REPLAY_POLICY_PACK]);
}

function registerRuntimeParticipant(bus, participant) {
    bus.getPluginDefinitionRegistry().upsert(createRuntimePluginDefinitionDescriptor(participant));
    bus.registerPlugin(participant);
    return participant;
}

function subscribeRuntimeParticipant(bus, participant) {
    registerRuntimeParticipant(bus, participant);
    bus.getMessageRouter().subscribeDeclaredMessages(participant);
    return participant;
}

function flushBus(bus) {
    bus.getQueueTransport().flush();
}

function createRuntimeFactSubscriber({
    pluginId,
    instanceId,
    messageName,
    room,
    scope = "branch",
    handler
}) {
    return {
        getName() {
            return pluginId;
        },

        getInstanceId() {
            return instanceId;
        },

        getRuntimeRoom() {
            return room;
        },

        setSender() {
        },

        getTransportMessageDescriptors() {
            return {
                accept: {},
                publish: {},
                subscribe: {
                    [messageName]: {
                        family: "fact",
                        room: room,
                        scope: scope
                    }
                }
            };
        },

        getTransportHandlers() {
            return {
                accept: {},
                subscribe: {
                    [messageName]: handler
                }
            };
        }
    };
}

function createRuntimeReplayRecord(name, meta = {}, {room = null} = {}) {
    return {
        phase: "send",
        normalizedName: name,
        family: "command",
        room: room,
        semanticKind: "semantic",
        raw: {
            head: "job",
            body: {
                name: name,
                family: "command",
                room: room,
                semantic: "semantic",
                meta: meta
            }
        }
    };
}

function createPlatformUiReplayRecord(name, body = {}) {
    return {
        phase: "send",
        normalizedName: name,
        family: "platform-ui",
        room: "platform.ui.menu",
        semanticKind: "semantic",
        raw: {
            head: "job",
            body: {
                name: name,
                family: "platform-ui",
                room: "platform.ui.menu",
                semantic: "semantic",
                ...body
            }
        }
    };
}

function getMenuItemByPath(menuBar, path) {
    let parts = typeof path === "string" ? path.split("/") : [];
    if (parts.length === 0) {
        return null;
    }

    let current = menuBar.getMenuBarItemByLabel(parts[0]);
    for (let i = 1; i < parts.length; i++) {
        let menu = current != null && typeof current.getMenu === "function"
            ? current.getMenu()
            : null;
        current = menu != null && typeof menu.getMenuItemByLabel === "function"
            ? menu.getMenuItemByLabel(parts[i])
            : null;
    }

    return current;
}

describe("runtime command replay policy", () => {

    it("contributes task and undo runtime commands without recording lifecycle facts", () => {
        let registry = new PluginDefinitionRegistry();
        registry.upsert(createRuntimePluginDefinitionDescriptor(new TaskRuntime({
            instanceId: "tasks",
            room: "workspace.tasks"
        })));
        registry.upsert(createRuntimePluginDefinitionDescriptor(new EditorUndoRuntime({
            instanceId: "undo",
            room: "workspace.undo"
        })));

        let bus = {
            getPluginDefinitionRegistry() {
                return registry;
            }
        };

        let recordAllowlist = PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus});
        let replayAllowlist = PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus});

        expect(recordAllowlist).toEqual(expect.arrayContaining([
            TASK_RUNTIME_RUN_TASK,
            TASK_RUNTIME_CANCEL_TASK,
            EDITOR_UNDO_CAPTURE_SNAPSHOT,
            EDITOR_UNDO_UNDO,
            EDITOR_UNDO_REDO
        ]));
        expect(replayAllowlist).toEqual(expect.arrayContaining([
            TASK_RUNTIME_RUN_TASK,
            TASK_RUNTIME_CANCEL_TASK,
            EDITOR_UNDO_CAPTURE_SNAPSHOT,
            EDITOR_UNDO_UNDO,
            EDITOR_UNDO_REDO
        ]));
        expect(recordAllowlist).not.toContain(TASK_RUNTIME_TASK_COMPLETED);
        expect(recordAllowlist).not.toContain(EDITOR_UNDO_SNAPSHOT_CAPTURED);
        expect(replayAllowlist).not.toContain(TASK_RUNTIME_TASK_COMPLETED);
        expect(replayAllowlist).not.toContain(EDITOR_UNDO_SNAPSHOT_CAPTURED);
    });

    it("contributes semantic component commands from runtime definitions", () => {
        let registry = new PluginDefinitionRegistry();
        let tabbedPane = new TabbedPane();

        tabbedPane.setRuntimeContract({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs",
            transport: {
                accept: {
                    [TABBED_PANE_SELECT_TAB]: {}
                },
                publish: {},
                subscribe: {}
            }
        });
        registry.upsert(createRuntimePluginDefinitionDescriptor(
            new PalettesTransportAdapter(new Palettes())
        ));
        registry.upsert(createRuntimePluginDefinitionDescriptor(
            new InstrumentsTransportAdapter(new Instruments())
        ));
        registry.upsert(createRuntimePluginDefinitionDescriptor(
            new ListTransportAdapter(new List())
        ));
        registry.upsert(createRuntimePluginDefinitionDescriptor(
            new HtmlSurfaceTransportAdapter(new HtmlSurface())
        ));
        registry.upsert(createRuntimePluginDefinitionDescriptor(
            new TreeTransportAdapter(new Tree())
        ));
        registry.upsert(createRuntimePluginDefinitionDescriptor(
            new TableTransportAdapter(new Table())
        ));
        registry.upsert(createRuntimePluginDefinitionDescriptor(
            new ModalDialogTransportAdapter(new ModalDialog())
        ));
        registry.upsert(createRuntimePluginDefinitionDescriptor(
            new SplitPaneTransportAdapter(new SplitPane())
        ));
        registry.upsert(createRuntimePluginDefinitionDescriptor(
            new FrameTransportAdapter(new Frame())
        ));
        registry.upsert(createRuntimePluginDefinitionDescriptor(
            new TabbedPaneTransportAdapter(tabbedPane)
        ));

        let bus = {
            getPluginDefinitionRegistry() {
                return registry;
            }
        };

        let recordAllowlist = PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus});
        let replayAllowlist = PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus});

        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(PALETTES_MOVE_SLOT);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(PALETTES_MOVE_SLOT);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(PALETTES_TRANSFER_SLOT);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(PALETTES_TRANSFER_SLOT);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(PALETTES_SELECT_SLOT);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(PALETTES_SELECT_SLOT);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(PALETTES_TOGGLE_SLOT_SELECTION);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(PALETTES_TOGGLE_SLOT_SELECTION);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(PALETTES_SET_SIZE_MODE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(PALETTES_SET_SIZE_MODE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(PALETTES_RESIZE_SLOT);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(PALETTES_RESIZE_SLOT);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(PALETTES_RESIZE_PANEL);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(PALETTES_RESIZE_PANEL);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(INSTRUMENTS_SELECT_ITEM);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(INSTRUMENTS_SELECT_ITEM);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(INSTRUMENTS_MOVE_ITEM);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(INSTRUMENTS_MOVE_ITEM);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(LIST_SELECT_ITEM);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(LIST_SELECT_ITEM);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(LIST_MOVE_ITEM);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(LIST_MOVE_ITEM);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(LIST_UPDATE_ITEM);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(LIST_UPDATE_ITEM);
        expect(recordAllowlist).toContain(HTML_SURFACE_SELECT_NODE);
        expect(replayAllowlist).toContain(HTML_SURFACE_SELECT_NODE);
        expect(recordAllowlist).toContain(HTML_SURFACE_CLEAR_SELECTION);
        expect(replayAllowlist).toContain(HTML_SURFACE_CLEAR_SELECTION);
        expect(recordAllowlist).toContain(HTML_SURFACE_PATCH_NODE_ATTRIBUTES);
        expect(replayAllowlist).toContain(HTML_SURFACE_PATCH_NODE_ATTRIBUTES);
        expect(recordAllowlist).not.toContain(HTML_SURFACE_SELECTION_CHANGED);
        expect(replayAllowlist).not.toContain(HTML_SURFACE_SELECTION_CHANGED);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(TREE_SELECT_NODE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(TREE_SELECT_NODE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(TREE_TOGGLE_NODE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(TREE_TOGGLE_NODE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(TREE_UPDATE_NODE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(TREE_UPDATE_NODE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(TABLE_SELECT_CELL);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(TABLE_SELECT_CELL);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(TABLE_UPDATE_CELL);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(TABLE_UPDATE_CELL);
        expect(recordAllowlist).toEqual(expect.arrayContaining([
            MODAL_DIALOG_OPEN,
            MODAL_DIALOG_CLOSE,
            MODAL_DIALOG_SET_CONTENT,
            MODAL_DIALOG_SELECT_CONTENT,
            MODAL_DIALOG_TRIGGER_ACTION
        ]));
        expect(replayAllowlist).toEqual(expect.arrayContaining([
            MODAL_DIALOG_OPEN,
            MODAL_DIALOG_CLOSE,
            MODAL_DIALOG_SET_CONTENT,
            MODAL_DIALOG_SELECT_CONTENT,
            MODAL_DIALOG_TRIGGER_ACTION
        ]));
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(SPLIT_PANE_RESIZE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(SPLIT_PANE_RESIZE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(SPLIT_PANE_SET_ORIENTATION);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(SPLIT_PANE_SET_ORIENTATION);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(SPLIT_PANE_INSERT_PANE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(SPLIT_PANE_INSERT_PANE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(SPLIT_PANE_REMOVE_PANE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(SPLIT_PANE_REMOVE_PANE);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .toContain(TABBED_PANE_SELECT_TAB);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .toContain(TABBED_PANE_SELECT_TAB);
        expect(recordAllowlist).not.toContain(FRAME_BEGIN_OPERATION_NOTICE);
        expect(recordAllowlist).not.toContain(FRAME_END_OPERATION_NOTICE);
        expect(recordAllowlist).not.toContain(FRAME_CLEAR_OPERATION_NOTICES);
        expect(replayAllowlist).not.toContain(FRAME_BEGIN_OPERATION_NOTICE);
        expect(replayAllowlist).not.toContain(FRAME_END_OPERATION_NOTICE);
        expect(replayAllowlist).not.toContain(FRAME_CLEAR_OPERATION_NOTICES);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus}))
            .not.toContain(TABBED_PANE_ACTIVE_CONTEXT_CHANGED);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus}))
            .not.toContain(TABBED_PANE_ACTIVE_CONTEXT_CHANGED);
    });

    it("records and replays real component intents without visual interaction noise", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let palettes = new Palettes();
        palettes.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "rightPalettes",
            room: "workspace.panels"
        });
        palettes.add(createSlot("slot-a"));
        palettes.add(createSlot("slot-b"));
        palettes.add(createSlot("slot-c"));
        registerRuntimeParticipant(bus, new PalettesTransportAdapter(palettes));

        let tabbedPane = new TabbedPane();
        tabbedPane.setRuntimeContract({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs",
            transport: {
                accept: {
                    [TABBED_PANE_SELECT_TAB]: {},
                    [TABBED_PANE_MOVE_TAB]: {},
                    [TABBED_PANE_UPDATE_TAB]: {}
                },
                publish: {},
                subscribe: {}
            }
        });
        tabbedPane.openContext({
            contextId: "ctx-a",
            title: "A",
            select: true
        });
        tabbedPane.openContext({
            contextId: "ctx-b",
            title: "B",
            select: false
        });
        tabbedPane.openContext({
            contextId: "ctx-c",
            title: "C",
            select: false
        });
        registerRuntimeParticipant(bus, new TabbedPaneTransportAdapter(tabbedPane));

        expect(palettes.requestMoveSlotToIndex("slot-c", 0)).toBe(true);
        expect(palettes.requestSelectSlotById("slot-b")).toBe(true);
        expect(palettes.requestToggleSlotSelectionById("slot-a")).toBe(true);
        expect(palettes.requestSetSizeMode("min")).toBe(true);
        expect(palettes.requestSetSlotHeightPx("slot-b", 174)).toBe(true);
        expect(palettes.requestSetPanelWidthPx(342)).toBe(true);
        expect(tabbedPane.requestSelectContext("ctx-b")).toBe(true);
        expect(tabbedPane.requestMoveContextToIndex("ctx-b", 0)).toBe(true);
        expect(tabbedPane.requestUpdateContext("ctx-a", {
            title: "A*"
        })).toBe(true);
        flushBus(bus);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => record.normalizedName)).toEqual([
            PALETTES_MOVE_SLOT,
            PALETTES_SELECT_SLOT,
            PALETTES_TOGGLE_SLOT_SELECTION,
            PALETTES_SET_SIZE_MODE,
            PALETTES_RESIZE_SLOT,
            PALETTES_RESIZE_PANEL,
            TABBED_PANE_SELECT_TAB,
            TABBED_PANE_MOVE_TAB,
            TABBED_PANE_UPDATE_TAB
        ]);
        expect(records.every((record) => record.phase === "send")).toBe(true);
        expect(records.every((record) => record.family === "command")).toBe(true);
        expect(records.every((record) => record.semanticKind === "semantic")).toBe(true);
        expect(records.every((record) => record.replayable === true)).toBe(true);
        expect(records.map((record) => record.raw.body.meta.target)).toEqual([
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            {
                pluginId: "InspectorTabs",
                instanceId: "inspectorTabs"
            },
            {
                pluginId: "InspectorTabs",
                instanceId: "inspectorTabs"
            },
            {
                pluginId: "InspectorTabs",
                instanceId: "inspectorTabs"
            }
        ]);

        expect(palettes.getSlots().map((slot) => slot.getId())).toEqual([
            "slot-c",
            "slot-a",
            "slot-b"
        ]);
        expect(palettes.getSelectedSlotId()).toBe("slot-a");
        expect(palettes.getSizeMode()).toBe("min");
        expect(palettes.getSlotHeightPx("slot-b")).toBe(174);
        expect(palettes.getPanelWidthPx()).toBe(342);
        expect(tabbedPane.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-b",
            "ctx-a",
            "ctx-c"
        ]);
        expect(tabbedPane.getActiveContextId()).toBe("ctx-b");
        expect(tabbedPane.getContextDescriptorById("ctx-a")).toMatchObject({
            label: "A*"
        });

        palettes.moveSlotToIndex("slot-c", 2);
        palettes.clearSelection();
        palettes.setSizeMode("normal");
        palettes.setSlotHeightPx("slot-b", null);
        palettes.setPanelWidthPx(null);
        tabbedPane.moveContextToIndex("ctx-b", 1);
        tabbedPane.selectContext("ctx-a");
        tabbedPane.updateContext("ctx-a", {
            title: "A"
        });
        expect(palettes.getSlots().map((slot) => slot.getId())).toEqual([
            "slot-a",
            "slot-b",
            "slot-c"
        ]);
        expect(palettes.getSelectedSlotId()).toBe(null);
        expect(palettes.getSizeMode()).toBe("normal");
        expect(palettes.getSlotHeightPx("slot-b")).toBe(null);
        expect(palettes.getPanelWidthPx()).toBe(null);
        expect(tabbedPane.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-a",
            "ctx-b",
            "ctx-c"
        ]);
        expect(tabbedPane.getActiveContextId()).toBe("ctx-a");

        bus.setRecorderConfig({
            enabled: false
        });
        let result = await replayBusRecords(bus, records);
        flushBus(bus);

        expect(result.ok).toBe(true);
        expect(result.preflight.ok).toBe(true);
        expect(result.preflight.skipped).toEqual([]);
        expect(result.preflight.replayableCount).toBe(9);
        expect(result.replayedNames).toEqual([
            PALETTES_MOVE_SLOT,
            PALETTES_SELECT_SLOT,
            PALETTES_TOGGLE_SLOT_SELECTION,
            PALETTES_SET_SIZE_MODE,
            PALETTES_RESIZE_SLOT,
            PALETTES_RESIZE_PANEL,
            TABBED_PANE_SELECT_TAB,
            TABBED_PANE_MOVE_TAB,
            TABBED_PANE_UPDATE_TAB
        ]);
        expect(result.preflight.routeDiagnostics.map((entry) => entry.routeSummary.owner)).toEqual([
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            {
                pluginId: "InspectorTabs",
                instanceId: "inspectorTabs"
            },
            {
                pluginId: "InspectorTabs",
                instanceId: "inspectorTabs"
            },
            {
                pluginId: "InspectorTabs",
                instanceId: "inspectorTabs"
            }
        ]);
        expect(palettes.getSlots().map((slot) => slot.getId())).toEqual([
            "slot-c",
            "slot-a",
            "slot-b"
        ]);
        expect(palettes.getSelectedSlotId()).toBe("slot-a");
        expect(palettes.getSizeMode()).toBe("min");
        expect(palettes.getSlotHeightPx("slot-b")).toBe(174);
        expect(palettes.getPanelWidthPx()).toBe(342);
        expect(tabbedPane.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-b",
            "ctx-a",
            "ctx-c"
        ]);
        expect(tabbedPane.getActiveContextId()).toBe("ctx-b");
        expect(tabbedPane.getContextDescriptorById("ctx-a")).toMatchObject({
            label: "A*"
        });
    });

    it("records and replays reference collection and modal dialog intents", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let listTarget = {
            pluginId: "List",
            instanceId: "tasksList"
        };
        let treeTarget = {
            pluginId: "Tree",
            instanceId: "projectTree"
        };
        let tableTarget = {
            pluginId: "Table",
            instanceId: "projectTable"
        };
        let modalTarget = {
            pluginId: "ModalDialog",
            instanceId: "settingsDialog"
        };
        let list = new List({
            items: ["alpha", "bravo", "charlie"]
        });
        let tree = new Tree({
            nodes: [{
                id: "root",
                label: "Root",
                expanded: true,
                children: [{
                    id: "child",
                    label: "Child"
                }]
            }]
        });
        let table = new Table({
            columns: ["name", "done"],
            rows: [{
                id: "row-a",
                cells: {
                    name: "Alpha task",
                    done: false
                }
            }]
        });
        let modal = new ModalDialog();
        let generalContent = new List();
        let advancedContent = new List();
        let modalActions = [];

        list.setRuntimeContract({
            ...listTarget,
            room: "workspace.collections.list"
        });
        tree.setRuntimeContract({
            ...treeTarget,
            room: "workspace.collections.tree"
        });
        table.setRuntimeContract({
            ...tableTarget,
            room: "workspace.collections.table"
        });
        modal.setRuntimeContract({
            ...modalTarget,
            room: "workspace.dialogs"
        });
        generalContent.setRuntimeContract({
            pluginId: "SettingsPanel",
            instanceId: "settingsGeneral"
        });
        advancedContent.setRuntimeContract({
            pluginId: "SettingsPanel",
            instanceId: "settingsAdvanced"
        });
        modal.insertChild(generalContent, "content");
        modal.insertChild(advancedContent, "content");
        modal.addPropertyChangeListener({
            firePropertyChange(event) {
                if (event.getPropertyName() === "MODAL_DIALOG_ACTION_TRIGGERED") {
                    modalActions.push(event.getNewValue());
                }
            }
        });

        registerRuntimeParticipant(bus, new ListTransportAdapter(list));
        registerRuntimeParticipant(bus, new TreeTransportAdapter(tree));
        registerRuntimeParticipant(bus, new TableTransportAdapter(table));
        registerRuntimeParticipant(bus, new ModalDialogTransportAdapter(modal));

        expect(list.requestSelectItem("bravo")).toBe(true);
        expect(list.requestUpdateItem("alpha", {
            label: "Alpha*"
        })).toBe(true);
        expect(list.requestMoveItem("bravo", "alpha", "before")).toBe(true);
        expect(tree.requestSelectNode("child")).toBe(true);
        expect(tree.requestToggleNode("root")).toBe(true);
        expect(tree.requestUpdateNode("child", {
            label: "Child*"
        })).toBe(true);
        expect(table.requestSelectCell("row-a", "done")).toBe(true);
        expect(table.requestUpdateCell("row-a", "done", true)).toBe(true);
        expect(modal.requestOpen({
            title: "Settings",
            message: "Ready",
            activeContentId: "settingsAdvanced",
            actions: [{
                id: "apply",
                label: "Apply",
                closeOnAction: false
            }]
        })).toBe(true);
        expect(modal.requestSetContent({
            title: "Updated",
            message: "Changed"
        })).toBe(true);
        expect(modal.requestSelectContent("settingsGeneral")).toBe(true);
        expect(modal.requestTriggerAction("apply")).toBe(true);
        expect(modal.requestClose()).toBe(true);
        flushBus(bus);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => record.normalizedName)).toEqual([
            LIST_SELECT_ITEM,
            LIST_UPDATE_ITEM,
            LIST_MOVE_ITEM,
            TREE_SELECT_NODE,
            TREE_TOGGLE_NODE,
            TREE_UPDATE_NODE,
            TABLE_SELECT_CELL,
            TABLE_UPDATE_CELL,
            MODAL_DIALOG_OPEN,
            MODAL_DIALOG_SET_CONTENT,
            MODAL_DIALOG_SELECT_CONTENT,
            MODAL_DIALOG_TRIGGER_ACTION,
            MODAL_DIALOG_CLOSE
        ]);
        expect(records.every((record) => record.family === "command")).toBe(true);
        expect(records.every((record) => record.semanticKind === "semantic")).toBe(true);
        expect(records.every((record) => record.replayable === true)).toBe(true);
        expect(records.map((record) => record.raw.body.meta.target)).toEqual([
            listTarget,
            listTarget,
            listTarget,
            treeTarget,
            treeTarget,
            treeTarget,
            tableTarget,
            tableTarget,
            modalTarget,
            modalTarget,
            modalTarget,
            modalTarget,
            modalTarget
        ]);

        expect(list.getItemDescriptors().map((item) => item.id)).toEqual(["bravo", "alpha", "charlie"]);
        expect(list.getSelectedItemId()).toBe("bravo");
        expect(list.getItemDescriptorById("alpha")).toMatchObject({
            label: "Alpha*"
        });
        expect(tree.getSelectedNodeId()).toBe("child");
        expect(tree.getNodeDescriptorById("root")).toMatchObject({
            expanded: false
        });
        expect(tree.getNodeDescriptorById("child")).toMatchObject({
            label: "Child*"
        });
        expect(table.getSelectedCell()).toEqual({
            rowId: "row-a",
            columnId: "done"
        });
        expect(table.getCellDescriptor("row-a", "done")).toMatchObject({
            value: true
        });
        expect(modal.isOpen()).toBe(false);
        expect(modal.getTitle()).toBe("Updated");
        expect(modal.getMessage()).toBe("Changed");
        expect(modal.getActiveContentId()).toBe("settingsGeneral");
        expect(modalActions).toEqual([expect.objectContaining({
            id: "apply"
        })]);

        list.setItems(["alpha", "bravo", "charlie"]);
        list.clearSelection();
        tree.setNodes([{
            id: "root",
            label: "Root",
            expanded: true,
            children: [{
                id: "child",
                label: "Child"
            }]
        }]);
        tree.clearSelection();
        table.setRows([{
            id: "row-a",
            cells: {
                name: "Alpha task",
                done: false
            }
        }]);
        table.clearSelection();
        modal.applyContentConfig({
            title: "",
            message: "",
            activeContentId: "settingsAdvanced",
            actions: [{
                id: "apply",
                label: "Apply",
                closeOnAction: false
            }]
        });
        modal.close();
        modalActions.length = 0;

        bus.setRecorderConfig({
            enabled: false
        });
        let result = await replayBusRecords(bus, records);
        flushBus(bus);

        expect(result.ok).toBe(true);
        expect(result.preflight.ok).toBe(true);
        expect(result.preflight.skipped).toEqual([]);
        expect(result.preflight.replayableCount).toBe(13);
        expect(result.replayedNames).toEqual(records.map((record) => record.normalizedName));
        expect(list.getItemDescriptors().map((item) => item.id)).toEqual(["bravo", "alpha", "charlie"]);
        expect(list.getSelectedItemId()).toBe("bravo");
        expect(list.getItemDescriptorById("alpha")).toMatchObject({
            label: "Alpha*"
        });
        expect(tree.getSelectedNodeId()).toBe("child");
        expect(tree.getNodeDescriptorById("root")).toMatchObject({
            expanded: false
        });
        expect(tree.getNodeDescriptorById("child")).toMatchObject({
            label: "Child*"
        });
        expect(table.getSelectedCell()).toEqual({
            rowId: "row-a",
            columnId: "done"
        });
        expect(table.getCellDescriptor("row-a", "done")).toMatchObject({
            value: true
        });
        expect(modal.isOpen()).toBe(false);
        expect(modal.getTitle()).toBe("Updated");
        expect(modal.getMessage()).toBe("Changed");
        expect(modal.getActiveContentId()).toBe("settingsGeneral");
        expect(modalActions).toEqual([expect.objectContaining({
            id: "apply"
        })]);
    });

    it("keeps frame operation notices out of macro record and replay", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let frameTarget = {
            pluginId: "Frame",
            instanceId: "rootFrame"
        };
        let frame = new Frame();

        frame.setRuntimeContract({
            ...frameTarget,
            room: "workspace.frame"
        });
        registerRuntimeParticipant(bus, new FrameTransportAdapter(frame));

        expect(frame.requestBeginOperationNotice("busy", "rgb(255 170 40 / 0.16)")).toBe(true);
        flushBus(bus);

        expect(frame.hasOperationNotice("busy")).toBe(true);
        expect(bus.getRecordReplayLog() || []).toEqual([]);

        let transientRecord = createRuntimeReplayRecord(FRAME_END_OPERATION_NOTICE, {
            target: frameTarget,
            source: frameTarget,
            noticeId: "busy"
        }, {
            room: "workspace.frame"
        });
        transientRecord.semanticKind = "transient";
        transientRecord.transient = true;
        transientRecord.raw.body.semantic = "transient";
        transientRecord.raw.body.transient = true;

        let result = await replayBusRecords(bus, [transientRecord], {
            allow: [FRAME_END_OPERATION_NOTICE]
        });
        flushBus(bus);

        expect(result.ok).toBe(false);
        expect(result.replayedCount).toBe(0);
        expect(result.preflight.skipped).toEqual([
            expect.objectContaining({
                index: 0,
                normalizedName: FRAME_END_OPERATION_NOTICE,
                reason: "transient-message"
            })
        ]);
        expect(frame.hasOperationNotice("busy")).toBe(true);
    });

    it("blocks legacy runtime command shapes during replay preflight", () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let paletteTarget = {
            pluginId: "Palettes",
            instanceId: "rightPalettes"
        };
        let tabTarget = {
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs"
        };
        let taskTarget = {
            pluginId: "TaskRuntime",
            instanceId: "tasks"
        };
        let undoTarget = {
            pluginId: "EditorUndoRuntime",
            instanceId: "undo"
        };
        let palettes = new Palettes();
        let tabbedPane = new TabbedPane();

        palettes.setRuntimeContract({
            ...paletteTarget,
            room: "workspace.panels"
        });
        palettes.add(createSlot("slot-a"));
        palettes.add(createSlot("slot-b"));
        palettes.add(createSlot("slot-c"));
        registerRuntimeParticipant(bus, new PalettesTransportAdapter(palettes));

        tabbedPane.setRuntimeContract({
            ...tabTarget,
            room: "workspace.inspector.tabs",
            transport: {
                accept: {
                    [TABBED_PANE_MOVE_TAB]: {}
                },
                publish: {},
                subscribe: {}
            }
        });
        tabbedPane.openContext({
            contextId: "ctx-a",
            title: "A"
        });
        tabbedPane.openContext({
            contextId: "ctx-b",
            title: "B",
            select: false
        });
        registerRuntimeParticipant(bus, new TabbedPaneTransportAdapter(tabbedPane));
        registerRuntimeParticipant(bus, new TaskRuntime({
            ...taskTarget,
            room: "workspace.tasks"
        }));
        registerRuntimeParticipant(bus, new EditorUndoRuntime({
            ...undoTarget,
            room: "workspace.undo"
        }));

        let records = [
            createRuntimeReplayRecord(PALETTES_MOVE_SLOT, {
                target: paletteTarget,
                source: paletteTarget,
                fromIndex: 2,
                toIndex: 0
            }, {
                room: "workspace.panels"
            }),
            createRuntimeReplayRecord(TABBED_PANE_MOVE_TAB, {
                target: tabTarget,
                source: tabTarget,
                fromIndex: 1,
                toIndex: 0
            }, {
                room: "workspace.inspector.tabs"
            }),
            createRuntimeReplayRecord(TASK_RUNTIME_RUN_TASK, {
                target: taskTarget,
                source: taskTarget,
                payload: {
                    taskType: "demo"
                }
            }, {
                room: "workspace.tasks"
            }),
            createRuntimeReplayRecord(EDITOR_UNDO_CAPTURE_SNAPSHOT, {
                target: undoTarget,
                source: undoTarget,
                input: {
                    contextId: "ctx-a",
                    state: {
                        value: 1
                    }
                }
            }, {
                room: "workspace.undo"
            })
        ];

        let preflight = createBusReplayPreflight(bus, records);

        expect(preflight.ok).toBe(false);
        expect(preflight.missingHandlers).toEqual([]);
        expect(preflight.validationErrors).toEqual([
            expect.objectContaining({
                index: 0,
                normalizedName: PALETTES_MOVE_SLOT,
                error: expect.stringContaining("sourceSlotId+targetSlotId")
            }),
            expect.objectContaining({
                index: 1,
                normalizedName: TABBED_PANE_MOVE_TAB,
                error: expect.stringContaining("context reference+toIndex")
            }),
            expect.objectContaining({
                index: 2,
                normalizedName: TASK_RUNTIME_RUN_TASK,
                error: expect.stringContaining("meta.task")
            }),
            expect.objectContaining({
                index: 3,
                normalizedName: EDITOR_UNDO_CAPTURE_SNAPSHOT,
                error: expect.stringContaining("meta.payload/meta.input")
            })
        ]);
    });

    it("validates explicitly replayed menu mutation metadata shape", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let menuBar = new MenuBar();
        let legacyRecord = createPlatformUiReplayRecord(CREATE_MENU_ITEMS, {
            payload: {
                menus: [{
                    path: "Window/Legacy"
                }]
            }
        });
        let canonicalRecord = createPlatformUiReplayRecord(CREATE_MENU_ITEMS, {
            meta: {
                menus: [{
                    path: "Window/Canonical"
                }]
            }
        });

        registerRuntimeParticipant(bus, new MenuBarTransportAdapter(menuBar));

        let blocked = createBusReplayPreflight(bus, [legacyRecord], {
            allow: [CREATE_MENU_ITEMS]
        });

        expect(blocked.ok).toBe(false);
        expect(blocked.missingHandlers).toEqual([]);
        expect(blocked.validationErrors).toEqual([
            expect.objectContaining({
                index: 0,
                normalizedName: CREATE_MENU_ITEMS,
                error: expect.stringContaining("event.meta")
            })
        ]);

        let allowed = await replayBusRecords(bus, [canonicalRecord], {
            allow: [CREATE_MENU_ITEMS]
        });
        flushBus(bus);

        expect(allowed.ok).toBe(true);
        expect(allowed.preflight.validationErrors).toEqual([]);
        expect(allowed.replayedNames).toEqual([
            CREATE_MENU_ITEMS
        ]);
        expect(getMenuItemByPath(menuBar, "Window/Canonical")).not.toBe(null);
    });

    it("blocks legacy instruments and split pane command shapes during replay preflight", () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let instrumentsTarget = {
            pluginId: "Instruments",
            instanceId: "leftInstruments"
        };
        let splitPaneTarget = {
            pluginId: "SplitPane",
            instanceId: "mainSplit"
        };
        let instruments = new Instruments();
        let splitPane = new SplitPane();

        instruments.setRuntimeContract({
            ...instrumentsTarget,
            room: "workspace.instruments"
        });
        instruments.replaceItemsFromState([{
            id: "tool-a"
        }, {
            id: "tool-b"
        }, {
            id: "tool-c"
        }]);
        splitPane.setRuntimeContract({
            ...splitPaneTarget,
            room: "workspace.layout"
        });
        registerRuntimeParticipant(bus, new InstrumentsTransportAdapter(instruments));
        registerRuntimeParticipant(bus, new SplitPaneTransportAdapter(splitPane));

        let selectLegacyPayload = createRuntimeReplayRecord(INSTRUMENTS_SELECT_ITEM, {
            target: instrumentsTarget,
            source: instrumentsTarget
        }, {
            room: "workspace.instruments"
        });
        selectLegacyPayload.raw.body.payload = {
            itemId: "tool-b"
        };

        let moveLegacyIndex = createRuntimeReplayRecord(INSTRUMENTS_MOVE_ITEM, {
            target: instrumentsTarget,
            source: instrumentsTarget,
            fromIndex: 0,
            toIndex: 2
        }, {
            room: "workspace.instruments"
        });

        let resizeLegacyPayload = createRuntimeReplayRecord(SPLIT_PANE_RESIZE, {
            target: splitPaneTarget,
            source: splitPaneTarget
        }, {
            room: "workspace.layout"
        });
        resizeLegacyPayload.raw.body.payload = {
            primarySizePx: 420
        };

        let orientationLegacyField = createRuntimeReplayRecord(SPLIT_PANE_SET_ORIENTATION, {
            target: splitPaneTarget,
            source: splitPaneTarget,
            direction: "vertical"
        }, {
            room: "workspace.layout"
        });

        let preflight = createBusReplayPreflight(bus, [
            selectLegacyPayload,
            moveLegacyIndex,
            resizeLegacyPayload,
            orientationLegacyField
        ]);

        expect(preflight.ok).toBe(false);
        expect(preflight.missingHandlers).toEqual([]);
        expect(preflight.validationErrors).toEqual([
            expect.objectContaining({
                index: 0,
                normalizedName: INSTRUMENTS_SELECT_ITEM,
                error: expect.stringContaining("event.meta")
            }),
            expect.objectContaining({
                index: 1,
                normalizedName: INSTRUMENTS_MOVE_ITEM,
                error: expect.stringContaining("sourceItemId+targetItemId")
            }),
            expect.objectContaining({
                index: 2,
                normalizedName: SPLIT_PANE_RESIZE,
                error: expect.stringContaining("event.meta")
            }),
            expect.objectContaining({
                index: 3,
                normalizedName: SPLIT_PANE_SET_ORIENTATION,
                error: expect.stringContaining("orientation")
            })
        ]);
    });

    it("blocks list item update commands that try to change item identity", () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let target = {
            pluginId: "List",
            instanceId: "tasksList"
        };
        let list = new List({
            items: ["alpha", "bravo"]
        });

        list.setRuntimeContract({
            ...target,
            room: "workspace.tasks"
        });
        registerRuntimeParticipant(bus, new ListTransportAdapter(list));

        let identityPatch = createRuntimeReplayRecord(LIST_UPDATE_ITEM, {
            target: target,
            source: target,
            itemId: "alpha",
            patch: {
                id: "bravo",
                label: "Bravo"
            }
        }, {
            room: "workspace.tasks"
        });

        let preflight = createBusReplayPreflight(bus, [
            identityPatch
        ]);

        expect(preflight.ok).toBe(false);
        expect(preflight.validationErrors).toEqual([
            expect.objectContaining({
                index: 0,
                normalizedName: LIST_UPDATE_ITEM,
                error: expect.stringContaining("must not change item id")
            })
        ]);
    });

    it("blocks tree node update commands that try to change node identity", () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let target = {
            pluginId: "Tree",
            instanceId: "projectTree"
        };
        let tree = new Tree({
            nodes: [{
                id: "root",
                children: [{
                    id: "child"
                }]
            }]
        });

        tree.setRuntimeContract({
            ...target,
            room: "workspace.tree"
        });
        registerRuntimeParticipant(bus, new TreeTransportAdapter(tree));

        let identityPatch = createRuntimeReplayRecord(TREE_UPDATE_NODE, {
            target: target,
            source: target,
            nodeId: "child",
            patch: {
                id: "renamed-child",
                label: "Renamed"
            }
        }, {
            room: "workspace.tree"
        });

        let preflight = createBusReplayPreflight(bus, [
            identityPatch
        ]);

        expect(preflight.ok).toBe(false);
        expect(preflight.validationErrors).toEqual([
            expect.objectContaining({
                index: 0,
                normalizedName: TREE_UPDATE_NODE,
                error: expect.stringContaining("must not change node id")
            })
        ]);
    });

    it("blocks table cell update commands without explicit cell value", () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let target = {
            pluginId: "Table",
            instanceId: "projectTable"
        };
        let table = new Table({
            columns: ["name", "done"],
            rows: [{
                id: "alpha",
                cells: {
                    name: "Alpha",
                    done: false
                }
            }]
        });

        table.setRuntimeContract({
            ...target,
            room: "workspace.table"
        });
        registerRuntimeParticipant(bus, new TableTransportAdapter(table));

        let missingValue = createRuntimeReplayRecord(TABLE_UPDATE_CELL, {
            target: target,
            source: target,
            rowId: "alpha",
            columnId: "done"
        }, {
            room: "workspace.table"
        });

        let preflight = createBusReplayPreflight(bus, [
            missingValue
        ]);

        expect(preflight.ok).toBe(false);
        expect(preflight.validationErrors).toEqual([
            expect.objectContaining({
                index: 0,
                normalizedName: TABLE_UPDATE_CELL,
                error: expect.stringContaining("rowId+columnId+value")
            })
        ]);
    });

    it("blocks legacy modal dialog command shapes during replay preflight", () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let target = {
            pluginId: "ModalDialog",
            instanceId: "settingsDialog"
        };
        let dialog = new ModalDialog();

        dialog.setRuntimeContract({
            ...target,
            room: "workspace.dialogs"
        });
        registerRuntimeParticipant(bus, new ModalDialogTransportAdapter(dialog));

        let openLegacyPayload = createRuntimeReplayRecord(MODAL_DIALOG_OPEN, {
            target: target,
            source: target
        }, {
            room: "workspace.dialogs"
        });
        openLegacyPayload.raw.body.payload = {
            title: "Legacy"
        };

        let selectLegacyId = createRuntimeReplayRecord(MODAL_DIALOG_SELECT_CONTENT, {
            target: target,
            source: target,
            id: "settingsGeneral"
        }, {
            room: "workspace.dialogs"
        });

        let triggerLegacyAction = createRuntimeReplayRecord(MODAL_DIALOG_TRIGGER_ACTION, {
            target: target,
            source: target,
            action: "apply"
        }, {
            room: "workspace.dialogs"
        });

        let preflight = createBusReplayPreflight(bus, [
            openLegacyPayload,
            selectLegacyId,
            triggerLegacyAction
        ]);

        expect(preflight.ok).toBe(false);
        expect(preflight.missingHandlers).toEqual([]);
        expect(preflight.validationErrors).toEqual([
            expect.objectContaining({
                index: 0,
                normalizedName: MODAL_DIALOG_OPEN,
                error: expect.stringContaining("event.meta")
            }),
            expect.objectContaining({
                index: 1,
                normalizedName: MODAL_DIALOG_SELECT_CONTENT,
                error: expect.stringContaining("contentId")
            }),
            expect.objectContaining({
                index: 2,
                normalizedName: MODAL_DIALOG_TRIGGER_ACTION,
                error: expect.stringContaining("actionId")
            })
        ]);
    });

    it("blocks legacy palettes and tabbed pane command shapes during replay preflight", () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let paletteTarget = {
            pluginId: "Palettes",
            instanceId: "rightPalettes"
        };
        let tabTarget = {
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs"
        };
        let palettes = new Palettes();
        let tabbedPane = new TabbedPane();

        palettes.setRuntimeContract({
            ...paletteTarget,
            room: "workspace.panels"
        });
        palettes.add(createSlot("slot-a"));
        palettes.add(createSlot("slot-b"));
        registerRuntimeParticipant(bus, new PalettesTransportAdapter(palettes));

        tabbedPane.setRuntimeContract({
            ...tabTarget,
            room: "workspace.inspector.tabs",
            transport: {
                accept: {
                    [TABBED_PANE_SELECT_TAB]: {},
                    [TABBED_PANE_CLOSE_TAB]: {},
                    [TABBED_PANE_UPDATE_TAB]: {}
                },
                publish: {},
                subscribe: {}
            }
        });
        tabbedPane.openContext({
            contextId: "ctx-a",
            title: "A"
        });
        tabbedPane.openContext({
            contextId: "ctx-b",
            title: "B",
            select: false
        });
        registerRuntimeParticipant(bus, new TabbedPaneTransportAdapter(tabbedPane));

        let selectSlotLegacyPayload = createRuntimeReplayRecord(PALETTES_SELECT_SLOT, {
            target: paletteTarget,
            source: paletteTarget
        }, {
            room: "workspace.panels"
        });
        selectSlotLegacyPayload.raw.body.payload = {
            slotId: "slot-b"
        };

        let toggleSlotLegacyId = createRuntimeReplayRecord(PALETTES_TOGGLE_SLOT_SELECTION, {
            target: paletteTarget,
            source: paletteTarget,
            id: "slot-a"
        }, {
            room: "workspace.panels"
        });

        let sizeModeLegacyField = createRuntimeReplayRecord(PALETTES_SET_SIZE_MODE, {
            target: paletteTarget,
            source: paletteTarget,
            mode: "min"
        }, {
            room: "workspace.panels"
        });

        let resizeSlotLegacyField = createRuntimeReplayRecord(PALETTES_RESIZE_SLOT, {
            target: paletteTarget,
            source: paletteTarget,
            slotId: "slot-a",
            height: 240
        }, {
            room: "workspace.panels"
        });

        let resizePanelLegacyField = createRuntimeReplayRecord(PALETTES_RESIZE_PANEL, {
            target: paletteTarget,
            source: paletteTarget,
            width: 360
        }, {
            room: "workspace.panels"
        });

        let selectTabLegacyPayload = createRuntimeReplayRecord(TABBED_PANE_SELECT_TAB, {
            target: tabTarget,
            source: tabTarget
        }, {
            room: "workspace.inspector.tabs"
        });
        selectTabLegacyPayload.raw.body.payload = {
            contextId: "ctx-b"
        };

        let closeTabLegacyField = createRuntimeReplayRecord(TABBED_PANE_CLOSE_TAB, {
            target: tabTarget,
            source: tabTarget,
            tabIndex: 1
        }, {
            room: "workspace.inspector.tabs"
        });

        let updateTabLegacyPatch = createRuntimeReplayRecord(TABBED_PANE_UPDATE_TAB, {
            target: tabTarget,
            source: tabTarget,
            contextId: "ctx-a",
            title: "A*"
        }, {
            room: "workspace.inspector.tabs"
        });

        let preflight = createBusReplayPreflight(bus, [
            selectSlotLegacyPayload,
            toggleSlotLegacyId,
            sizeModeLegacyField,
            resizeSlotLegacyField,
            resizePanelLegacyField,
            selectTabLegacyPayload,
            closeTabLegacyField,
            updateTabLegacyPatch
        ]);

        expect(preflight.ok).toBe(false);
        expect(preflight.missingHandlers).toEqual([]);
        expect(preflight.validationErrors).toEqual([
            expect.objectContaining({
                index: 0,
                normalizedName: PALETTES_SELECT_SLOT,
                error: expect.stringContaining("event.meta")
            }),
            expect.objectContaining({
                index: 1,
                normalizedName: PALETTES_TOGGLE_SLOT_SELECTION,
                error: expect.stringContaining("slotId")
            }),
            expect.objectContaining({
                index: 2,
                normalizedName: PALETTES_SET_SIZE_MODE,
                error: expect.stringContaining("sizeMode")
            }),
            expect.objectContaining({
                index: 3,
                normalizedName: PALETTES_RESIZE_SLOT,
                error: expect.stringContaining("heightPx")
            }),
            expect.objectContaining({
                index: 4,
                normalizedName: PALETTES_RESIZE_PANEL,
                error: expect.stringContaining("widthPx")
            }),
            expect.objectContaining({
                index: 5,
                normalizedName: TABBED_PANE_SELECT_TAB,
                error: expect.stringContaining("event.meta")
            }),
            expect.objectContaining({
                index: 6,
                normalizedName: TABBED_PANE_CLOSE_TAB,
                error: expect.stringContaining("context reference")
            }),
            expect.objectContaining({
                index: 7,
                normalizedName: TABBED_PANE_UPDATE_TAB,
                error: expect.stringContaining("patch")
            })
        ]);
    });

    it("filters repeated component intents by room branch during replay", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let left = new Palettes();
        let right = new Palettes();

        left.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "leftPalettes",
            room: "workspace.left.panels"
        });
        right.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "rightPalettes",
            room: "workspace.right.panels"
        });
        left.add(createSlot("left-a"));
        left.add(createSlot("left-b"));
        left.add(createSlot("left-c"));
        right.add(createSlot("right-a"));
        right.add(createSlot("right-b"));
        right.add(createSlot("right-c"));
        registerRuntimeParticipant(bus, new PalettesTransportAdapter(left));
        registerRuntimeParticipant(bus, new PalettesTransportAdapter(right));

        expect(left.requestSetSlotHeightPx("left-b", 150)).toBe(true);
        expect(right.requestSetSlotHeightPx("right-b", 222)).toBe(true);
        expect(left.requestMoveSlotToIndex("left-c", 0)).toBe(true);
        expect(right.requestMoveSlotToIndex("right-c", 0)).toBe(true);
        flushBus(bus);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => record.normalizedName)).toEqual([
            PALETTES_RESIZE_SLOT,
            PALETTES_RESIZE_SLOT,
            PALETTES_MOVE_SLOT,
            PALETTES_MOVE_SLOT
        ]);
        expect(left.getSlots().map((slot) => slot.getId())).toEqual([
            "left-c",
            "left-a",
            "left-b"
        ]);
        expect(right.getSlots().map((slot) => slot.getId())).toEqual([
            "right-c",
            "right-a",
            "right-b"
        ]);

        left.setSlotHeightPx("left-b", null);
        right.setSlotHeightPx("right-b", null);
        left.moveSlotToIndex("left-c", 2);
        right.moveSlotToIndex("right-c", 2);
        expect(left.getSlots().map((slot) => slot.getId())).toEqual([
            "left-a",
            "left-b",
            "left-c"
        ]);
        expect(right.getSlots().map((slot) => slot.getId())).toEqual([
            "right-a",
            "right-b",
            "right-c"
        ]);

        bus.setRecorderConfig({
            enabled: false
        });
        let result = await replayBusRecords(bus, records, {
            allowRooms: ["workspace.right"]
        });
        flushBus(bus);

        expect(result.ok).toBe(true);
        expect(result.preflight.ok).toBe(true);
        expect(result.preflight.replayableCount).toBe(2);
        expect(result.preflight.skipped).toEqual([
            expect.objectContaining({
                index: 0,
                normalizedName: PALETTES_RESIZE_SLOT,
                room: "workspace.left.panels",
                reason: "not-allowlisted",
                filterDecision: expect.objectContaining({
                    reason: "room-not-allowed"
                })
            }),
            expect.objectContaining({
                index: 2,
                normalizedName: PALETTES_MOVE_SLOT,
                room: "workspace.left.panels",
                reason: "not-allowlisted",
                filterDecision: expect.objectContaining({
                    reason: "room-not-allowed"
                })
            })
        ]);
        expect(result.preflight.filterSummary.roomMatches.allow).toEqual({
            count: 2,
            rules: [{
                rule: "workspace.right",
                count: 2
            }]
        });
        expect(result.preflight.routeDiagnostics.map((entry) => entry.routeSummary.owner)).toEqual([
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            }
        ]);
        expect(result.replayedNames).toEqual([
            PALETTES_RESIZE_SLOT,
            PALETTES_MOVE_SLOT
        ]);
        expect(left.getSlotHeightPx("left-b")).toBe(null);
        expect(left.getSlots().map((slot) => slot.getId())).toEqual([
            "left-a",
            "left-b",
            "left-c"
        ]);
        expect(right.getSlotHeightPx("right-b")).toBe(222);
        expect(right.getSlots().map((slot) => slot.getId())).toEqual([
            "right-c",
            "right-a",
            "right-b"
        ]);
    });

    it("filters repeated split pane intents by room branch during replay", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let left = new SplitPane();
        let right = new SplitPane();

        left.setRuntimeContract({
            pluginId: "SplitPane",
            instanceId: "leftSplit",
            room: "workspace.left.layout"
        });
        right.setRuntimeContract({
            pluginId: "SplitPane",
            instanceId: "rightSplit",
            room: "workspace.right.layout"
        });
        registerRuntimeParticipant(bus, new SplitPaneTransportAdapter(left));
        registerRuntimeParticipant(bus, new SplitPaneTransportAdapter(right));

        expect(left.requestSetPrimarySizePx(260)).toBe(true);
        expect(right.requestSetPrimarySizePx(420)).toBe(true);
        expect(left.requestSetOrientation("vertical")).toBe(true);
        expect(right.requestSetOrientation("vertical")).toBe(true);
        flushBus(bus);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => ({
            name: record.normalizedName,
            room: record.room,
            target: record.raw.body.meta.target
        }))).toEqual([{
            name: SPLIT_PANE_RESIZE,
            room: "workspace.left.layout",
            target: {
                pluginId: "SplitPane",
                instanceId: "leftSplit"
            }
        }, {
            name: SPLIT_PANE_RESIZE,
            room: "workspace.right.layout",
            target: {
                pluginId: "SplitPane",
                instanceId: "rightSplit"
            }
        }, {
            name: SPLIT_PANE_SET_ORIENTATION,
            room: "workspace.left.layout",
            target: {
                pluginId: "SplitPane",
                instanceId: "leftSplit"
            }
        }, {
            name: SPLIT_PANE_SET_ORIENTATION,
            room: "workspace.right.layout",
            target: {
                pluginId: "SplitPane",
                instanceId: "rightSplit"
            }
        }]);
        expect(records.every((record) => record.family === "command")).toBe(true);
        expect(records.every((record) => record.semanticKind === "semantic")).toBe(true);
        expect(records.every((record) => record.replayable === true)).toBe(true);
        expect(left.getPrimarySizePx()).toBe(260);
        expect(right.getPrimarySizePx()).toBe(420);
        expect(left.getOrientation()).toBe("vertical");
        expect(right.getOrientation()).toBe("vertical");

        left.setPrimarySizePx(100);
        right.setPrimarySizePx(100);
        left.setOrientation("horizontal");
        right.setOrientation("horizontal");

        bus.setRecorderConfig({
            enabled: false
        });
        let result = await replayBusRecords(bus, records, {
            allowRooms: ["workspace.right"]
        });
        flushBus(bus);

        expect(result.ok).toBe(true);
        expect(result.preflight.ok).toBe(true);
        expect(result.preflight.replayableCount).toBe(2);
        expect(result.preflight.skipped).toEqual([
            expect.objectContaining({
                index: 0,
                normalizedName: SPLIT_PANE_RESIZE,
                room: "workspace.left.layout",
                reason: "not-allowlisted",
                filterDecision: expect.objectContaining({
                    reason: "room-not-allowed"
                })
            }),
            expect.objectContaining({
                index: 2,
                normalizedName: SPLIT_PANE_SET_ORIENTATION,
                room: "workspace.left.layout",
                reason: "not-allowlisted",
                filterDecision: expect.objectContaining({
                    reason: "room-not-allowed"
                })
            })
        ]);
        expect(result.preflight.filterSummary.roomMatches.allow).toEqual({
            count: 2,
            rules: [{
                rule: "workspace.right",
                count: 2
            }]
        });
        expect(result.preflight.routeDiagnostics.map((entry) => entry.routeSummary.owner)).toEqual([
            {
                pluginId: "SplitPane",
                instanceId: "rightSplit"
            },
            {
                pluginId: "SplitPane",
                instanceId: "rightSplit"
            }
        ]);
        expect(result.replayedNames).toEqual([
            SPLIT_PANE_RESIZE,
            SPLIT_PANE_SET_ORIENTATION
        ]);
        expect(left.getPrimarySizePx()).toBe(100);
        expect(left.getOrientation()).toBe("horizontal");
        expect(right.getPrimarySizePx()).toBe(420);
        expect(right.getOrientation()).toBe("vertical");
    });

    it("records and replays split pane topology commands", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let splitPane = new SplitPane();

        splitPane.setRuntimeContract({
            pluginId: "SplitPane",
            instanceId: "workspaceSplit",
            room: "workspace.layout"
        });
        registerRuntimeParticipant(bus, new SplitPaneTransportAdapter(splitPane));

        expect(splitPane.requestInsertPane("preview", 1, {
            sizePx: 300,
            minSizePx: 180
        })).toBe(true);
        flushBus(bus);
        expect(splitPane.getPaneIds()).toEqual(["start", "preview", "end"]);

        expect(splitPane.requestRemovePane("preview")).toBe(true);
        flushBus(bus);
        expect(splitPane.getPaneIds()).toEqual(["start", "end"]);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => record.normalizedName)).toEqual([
            SPLIT_PANE_INSERT_PANE,
            SPLIT_PANE_REMOVE_PANE
        ]);
        expect(records[0].raw.body.meta).toMatchObject({
            pane: {
                id: "preview",
                sizePx: 300,
                minSizePx: 180
            },
            index: 1,
            target: {
                pluginId: "SplitPane",
                instanceId: "workspaceSplit"
            }
        });
        expect(records[1].raw.body.meta).toMatchObject({
            paneId: "preview",
            target: {
                pluginId: "SplitPane",
                instanceId: "workspaceSplit"
            }
        });

        bus.setRecorderConfig({
            enabled: false
        });

        let insertResult = await replayBusRecords(bus, [records[0]], {
            allowRooms: ["workspace.layout"]
        });
        flushBus(bus);
        expect(insertResult.ok).toBe(true);
        expect(insertResult.preflight.ok).toBe(true);
        expect(insertResult.replayedNames).toEqual([SPLIT_PANE_INSERT_PANE]);
        expect(splitPane.getPaneIds()).toEqual(["start", "preview", "end"]);

        let removeResult = await replayBusRecords(bus, [records[1]], {
            allowRooms: ["workspace.layout"]
        });
        flushBus(bus);
        expect(removeResult.ok).toBe(true);
        expect(removeResult.preflight.ok).toBe(true);
        expect(removeResult.replayedNames).toEqual([SPLIT_PANE_REMOVE_PANE]);
        expect(splitPane.getPaneIds()).toEqual(["start", "end"]);
    });

    it("filters repeated tabbed pane intents by room branch during replay", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let left = new TabbedPane();
        let right = new TabbedPane();

        left.setRuntimeContract({
            pluginId: "GenericTabs",
            instanceId: "leftTabs",
            room: "workspace.left.tabs",
            transport: {
                accept: {
                    [TABBED_PANE_SELECT_TAB]: {},
                    [TABBED_PANE_UPDATE_TAB]: {}
                },
                publish: {},
                subscribe: {}
            }
        });
        right.setRuntimeContract({
            pluginId: "GenericTabs",
            instanceId: "rightTabs",
            room: "workspace.right.tabs",
            transport: {
                accept: {
                    [TABBED_PANE_SELECT_TAB]: {},
                    [TABBED_PANE_UPDATE_TAB]: {}
                },
                publish: {},
                subscribe: {}
            }
        });
        left.openContext({
            contextId: "overview",
            title: "Left Overview",
            select: true
        });
        left.openContext({
            contextId: "notes",
            title: "Left Notes",
            select: false
        });
        right.openContext({
            contextId: "overview",
            title: "Right Overview",
            select: true
        });
        right.openContext({
            contextId: "notes",
            title: "Right Notes",
            select: false
        });
        registerRuntimeParticipant(bus, new TabbedPaneTransportAdapter(left));
        registerRuntimeParticipant(bus, new TabbedPaneTransportAdapter(right));

        expect(left.requestSelectContext("notes")).toBe(true);
        expect(right.requestSelectContext("notes")).toBe(true);
        expect(left.requestUpdateContext("notes", {
            title: "Left Notes*"
        })).toBe(true);
        expect(right.requestUpdateContext("notes", {
            title: "Right Notes*"
        })).toBe(true);
        flushBus(bus);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => ({
            name: record.normalizedName,
            room: record.room,
            target: record.raw.body.meta.target,
            contextId: record.raw.body.meta.contextId
        }))).toEqual([{
            name: TABBED_PANE_SELECT_TAB,
            room: "workspace.left.tabs",
            target: {
                pluginId: "GenericTabs",
                instanceId: "leftTabs"
            },
            contextId: "notes"
        }, {
            name: TABBED_PANE_SELECT_TAB,
            room: "workspace.right.tabs",
            target: {
                pluginId: "GenericTabs",
                instanceId: "rightTabs"
            },
            contextId: "notes"
        }, {
            name: TABBED_PANE_UPDATE_TAB,
            room: "workspace.left.tabs",
            target: {
                pluginId: "GenericTabs",
                instanceId: "leftTabs"
            },
            contextId: "notes"
        }, {
            name: TABBED_PANE_UPDATE_TAB,
            room: "workspace.right.tabs",
            target: {
                pluginId: "GenericTabs",
                instanceId: "rightTabs"
            },
            contextId: "notes"
        }]);
        expect(records.every((record) => record.family === "command")).toBe(true);
        expect(records.every((record) => record.semanticKind === "semantic")).toBe(true);
        expect(records.every((record) => record.replayable === true)).toBe(true);
        expect(left.getActiveContextId()).toBe("notes");
        expect(right.getActiveContextId()).toBe("notes");
        expect(left.getContextDescriptorById("notes")).toMatchObject({
            label: "Left Notes*"
        });
        expect(right.getContextDescriptorById("notes")).toMatchObject({
            label: "Right Notes*"
        });

        bus.setRecorderConfig({
            enabled: false
        });
        left.selectContext("overview");
        right.selectContext("overview");
        left.updateContext("notes", {
            title: "Left Notes"
        });
        right.updateContext("notes", {
            title: "Right Notes"
        });
        flushBus(bus);

        let result = await replayBusRecords(bus, records, {
            allowRooms: ["workspace.right"]
        });
        flushBus(bus);

        expect(result.ok).toBe(true);
        expect(result.preflight.ok).toBe(true);
        expect(result.preflight.replayableCount).toBe(2);
        expect(result.preflight.skipped).toEqual([
            expect.objectContaining({
                index: 0,
                normalizedName: TABBED_PANE_SELECT_TAB,
                room: "workspace.left.tabs",
                reason: "not-allowlisted",
                filterDecision: expect.objectContaining({
                    reason: "room-not-allowed"
                })
            }),
            expect.objectContaining({
                index: 2,
                normalizedName: TABBED_PANE_UPDATE_TAB,
                room: "workspace.left.tabs",
                reason: "not-allowlisted",
                filterDecision: expect.objectContaining({
                    reason: "room-not-allowed"
                })
            })
        ]);
        expect(result.preflight.filterSummary.roomMatches.allow).toEqual({
            count: 2,
            rules: [{
                rule: "workspace.right",
                count: 2
            }]
        });
        expect(result.preflight.routeDiagnostics.map((entry) => entry.routeSummary.owner)).toEqual([
            {
                pluginId: "GenericTabs",
                instanceId: "rightTabs"
            },
            {
                pluginId: "GenericTabs",
                instanceId: "rightTabs"
            }
        ]);
        expect(result.replayedNames).toEqual([
            TABBED_PANE_SELECT_TAB,
            TABBED_PANE_UPDATE_TAB
        ]);
        expect(left.getActiveContextId()).toBe("overview");
        expect(right.getActiveContextId()).toBe("notes");
        expect(left.getContextDescriptorById("notes")).toMatchObject({
            label: "Left Notes"
        });
        expect(right.getContextDescriptorById("notes")).toMatchObject({
            label: "Right Notes*"
        });
        expect(left.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "overview",
            "notes"
        ]);
        expect(right.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "overview",
            "notes"
        ]);
    });

    it("filters repeated component intents by room branch during recording", () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let skipped = [];
        let left = new Palettes();
        let right = new Palettes();

        left.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "leftPalettes",
            room: "workspace.left.panels"
        });
        right.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "rightPalettes",
            room: "workspace.right.panels"
        });
        left.add(createSlot("left-a"));
        left.add(createSlot("left-b"));
        right.add(createSlot("right-a"));
        right.add(createSlot("right-b"));
        registerRuntimeParticipant(bus, new PalettesTransportAdapter(left));
        registerRuntimeParticipant(bus, new PalettesTransportAdapter(right));
        bus.setRecorderConfig({
            enabled: true,
            mode: "macro-record",
            phases: ["send"],
            allowRooms: ["workspace.right"],
            onSkip(record) {
                skipped.push(record);
            }
        });

        expect(left.requestSetSlotHeightPx("left-b", 150)).toBe(true);
        expect(right.requestSetSlotHeightPx("right-b", 222)).toBe(true);
        expect(left.requestMoveSlotToIndex("left-b", 0)).toBe(true);
        expect(right.requestMoveSlotToIndex("right-b", 0)).toBe(true);
        flushBus(bus);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => ({
            name: record.normalizedName,
            room: record.room,
            target: record.raw.body.meta.target
        }))).toEqual([{
            name: PALETTES_RESIZE_SLOT,
            room: "workspace.right.panels",
            target: {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            }
        }, {
            name: PALETTES_MOVE_SLOT,
            room: "workspace.right.panels",
            target: {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            }
        }]);
        expect(records.map((record) => record.recordDecision.filterDecision.roomMatches)).toEqual([{
            allow: "workspace.right",
            exclude: null
        }, {
            allow: "workspace.right",
            exclude: null
        }]);
        expect(skipped).toEqual([
            expect.objectContaining({
                normalizedName: PALETTES_RESIZE_SLOT,
                room: "workspace.left.panels",
                recordDecision: expect.objectContaining({
                    reason: "filter-blocked",
                    filterDecision: expect.objectContaining({
                        reason: "room-not-allowed",
                        roomMatches: {
                            allow: null,
                            exclude: null
                        }
                    })
                })
            }),
            expect.objectContaining({
                normalizedName: PALETTES_MOVE_SLOT,
                room: "workspace.left.panels",
                recordDecision: expect.objectContaining({
                    reason: "filter-blocked",
                    filterDecision: expect.objectContaining({
                        reason: "room-not-allowed",
                        roomMatches: {
                            allow: null,
                            exclude: null
                        }
                    })
                })
            })
        ]);
    });

    it("records and replays external host visibility intents", async () => {
        let bus = createRuntimeBusWithPolicyPacks([PLATFORM_UI_REPLAY_POLICY_PACK]);
        let host = new ExternalPluginHost();
        let target = {
            pluginId: "WidgetHost",
            instanceId: "widgetHost"
        };

        host.setRuntimeContract({
            ...target,
            room: "workspace.widget.host"
        });
        host.setVisible(false);
        registerRuntimeParticipant(bus, new ExternalPluginHostTransportAdapter(host));

        expect(host.requestShow()).toBe(true);
        flushBus(bus);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => record.normalizedName)).toEqual([
            EXTERNAL_PLUGIN_HOST_SHOW
        ]);
        expect(records[0]).toMatchObject({
            phase: "send",
            normalizedName: EXTERNAL_PLUGIN_HOST_SHOW,
            family: "platform-ui",
            room: "workspace.widget.host",
            semanticKind: "semantic",
            recordable: true,
            replayable: true
        });
        expect(records[0].raw.body).toMatchObject({
            name: EXTERNAL_PLUGIN_HOST_SHOW,
            family: "platform-ui",
            room: "workspace.widget.host",
            semantic: "semantic",
            meta: {
                target: target,
                source: target
            }
        });
        expect(host.isVisible()).toBe(true);

        host.setVisible(false);
        bus.setRecorderConfig({
            enabled: false
        });

        let result = await replayBusRecords(bus, records);
        flushBus(bus);

        expect(result.ok).toBe(true);
        expect(result.preflight.ok).toBe(true);
        expect(result.preflight.skipped).toEqual([]);
        expect(result.preflight.replayableCount).toBe(1);
        expect(result.replayedNames).toEqual([
            EXTERNAL_PLUGIN_HOST_SHOW
        ]);
        expect(result.preflight.routeDiagnostics[0].routeSummary.owner).toEqual(target);
        expect(host.isVisible()).toBe(true);
    });

    it("records and replays external owner-context facts from descriptor policy", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let factName = "PAGE_BUILDER_CONTEXT_OBSERVED";
        let target = {
            pluginId: "PageBuilderContextProbe",
            instanceId: "pageBuilderContextProbe"
        };
        let observed = [];
        let plugin = new DomBoundExternalPlugin({
            ...target,
            room: "workspace.pageBuilder.host",
            transport: {
                publish: {
                    [factName]: {
                        family: "fact",
                        semantic: "semantic",
                        recordable: true,
                        replayable: true
                    }
                }
            }
        });
        let subscriber = createRuntimeFactSubscriber({
            pluginId: "PageBuilderInspector",
            instanceId: "pageBuilderInspector",
            messageName: factName,
            room: "workspace.pageBuilder",
            scope: "branch",
            handler(event) {
                observed.push(event);
            }
        });

        registerRuntimeParticipant(bus, plugin);
        subscribeRuntimeParticipant(bus, subscriber);
        plugin.ownerContextChanged(null, {
            ownerContext: {
                contextId: "document-home",
                contextData: {
                    resourceUri: "iframe://page/home",
                    selectedNodeId: "hero-title",
                    viewportId: "desktop"
                }
            }
        });

        expect(plugin.publishOwnerContextFact(factName, {
            phase: "selected"
        })).toBe(true);
        flushBus(bus);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => record.normalizedName)).toEqual([
            factName
        ]);
        expect(records[0]).toMatchObject({
            phase: "send",
            normalizedName: factName,
            family: "fact",
            room: "workspace.pageBuilder.host",
            semanticKind: "semantic",
            recordable: true,
            replayable: true
        });
        expect(records[0].recordDecision.familyDecision).toMatchObject({
            ok: true,
            family: "fact",
            recordableFamilies: ["fact"],
            source: "recordableFamilies"
        });
        expect(records[0].raw.body).toMatchObject({
            name: factName,
            family: "fact",
            room: "workspace.pageBuilder.host",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                contextId: "document-home",
                resourceUri: "iframe://page/home",
                selectedNodeId: "hero-title",
                viewportId: "desktop",
                phase: "selected"
            }
        });
        expect(observed.map((event) => event.meta.contextId)).toEqual([
            "document-home"
        ]);

        observed.length = 0;
        bus.setRecorderConfig({
            enabled: false
        });

        let result = await replayBusRecords(bus, records);
        flushBus(bus);

        expect(result.ok).toBe(true);
        expect(result.preflight.ok).toBe(true);
        expect(result.preflight.skipped).toEqual([]);
        expect(result.preflight.replayableCount).toBe(1);
        expect(result.replayedNames).toEqual([
            factName
        ]);
        expect(result.preflight.routeDiagnostics[0].routeSummary).toMatchObject({
            routeFound: true,
            routeType: "fan-out",
            publisher: target,
            subscriberCount: 1,
            recipientCount: 1
        });
        expect(observed.map((event) => event.meta)).toEqual([
            expect.objectContaining({
                target: target,
                source: target,
                contextId: "document-home",
                resourceUri: "iframe://page/home",
                selectedNodeId: "hero-title",
                viewportId: "desktop",
                phase: "selected"
            })
        ]);
    });

    it("records and replays instruments selection and reorder intents", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let instruments = new Instruments();
        let target = {
            pluginId: "Instruments",
            instanceId: "leftInstruments"
        };

        instruments.setRuntimeContract({
            ...target,
            room: "workspace.instruments"
        });
        instruments.replaceItemsFromState([{
            id: "tool-a",
            target: {
                pluginId: "Alpha",
                instanceId: null
            }
        }, {
            id: "tool-b",
            target: {
                pluginId: "Beta",
                instanceId: null
            }
        }, {
            id: "tool-c",
            target: {
                pluginId: "Gamma",
                instanceId: null
            }
        }]);
        instruments.selectItemById("tool-a");
        registerRuntimeParticipant(bus, new InstrumentsTransportAdapter(instruments));

        expect(instruments.requestSelectItem("tool-b")).toBe(true);
        expect(instruments.requestMoveItem("tool-a", "tool-c", "before")).toBe(true);
        flushBus(bus);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => record.normalizedName)).toEqual([
            INSTRUMENTS_SELECT_ITEM,
            INSTRUMENTS_MOVE_ITEM
        ]);
        expect(records[0]).toMatchObject({
            phase: "send",
            normalizedName: INSTRUMENTS_SELECT_ITEM,
            family: "command",
            room: "workspace.instruments",
            semanticKind: "semantic",
            recordable: true,
            replayable: true
        });
        expect(records[0].raw.body).toMatchObject({
            name: INSTRUMENTS_SELECT_ITEM,
            family: "command",
            room: "workspace.instruments",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                itemId: "tool-b"
            }
        });
        expect(records[1]).toMatchObject({
            phase: "send",
            normalizedName: INSTRUMENTS_MOVE_ITEM,
            family: "command",
            room: "workspace.instruments",
            semanticKind: "semantic",
            recordable: true,
            replayable: true
        });
        expect(records[1].raw.body).toMatchObject({
            name: INSTRUMENTS_MOVE_ITEM,
            family: "command",
            room: "workspace.instruments",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                sourceItemId: "tool-a",
                targetItemId: "tool-c",
                position: "before"
            }
        });
        expect(instruments.getSelectedItemId()).toBe("tool-b");
        expect(instruments.getItemDescriptors().map((item) => item.id)).toEqual([
            "tool-b",
            "tool-a",
            "tool-c"
        ]);

        instruments.replaceItemsFromState([{
            id: "tool-a",
            target: {
                pluginId: "Alpha",
                instanceId: null
            }
        }, {
            id: "tool-b",
            target: {
                pluginId: "Beta",
                instanceId: null
            }
        }, {
            id: "tool-c",
            target: {
                pluginId: "Gamma",
                instanceId: null
            }
        }]);
        instruments.selectItemById("tool-a");
        bus.setRecorderConfig({
            enabled: false
        });

        let result = await replayBusRecords(bus, records);
        flushBus(bus);

        expect(result.ok).toBe(true);
        expect(result.preflight.ok).toBe(true);
        expect(result.preflight.skipped).toEqual([]);
        expect(result.preflight.replayableCount).toBe(2);
        expect(result.replayedNames).toEqual([
            INSTRUMENTS_SELECT_ITEM,
            INSTRUMENTS_MOVE_ITEM
        ]);
        expect(result.preflight.routeDiagnostics.map((entry) => entry.routeSummary.owner)).toEqual([
            target,
            target
        ]);
        expect(instruments.getSelectedItemId()).toBe("tool-b");
        expect(instruments.getItemDescriptors().map((item) => item.id)).toEqual([
            "tool-b",
            "tool-a",
            "tool-c"
        ]);
    });

    it("records and replays list selection and reorder intents", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let list = new List({
            items: ["alpha", "bravo", "charlie"]
        });
        let target = {
            pluginId: "List",
            instanceId: "tasksList"
        };

        list.setRuntimeContract({
            ...target,
            room: "workspace.tasks"
        });
        list.selectItemById("alpha");
        registerRuntimeParticipant(bus, new ListTransportAdapter(list));

        expect(list.requestSelectItem("bravo")).toBe(true);
        expect(list.requestUpdateItem("bravo", {
            data: {
                checked: true
            }
        })).toBe(true);
        expect(list.requestMoveItem("alpha", "charlie", "before")).toBe(true);
        flushBus(bus);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => record.normalizedName)).toEqual([
            LIST_SELECT_ITEM,
            LIST_UPDATE_ITEM,
            LIST_MOVE_ITEM
        ]);
        expect(records[0]).toMatchObject({
            phase: "send",
            normalizedName: LIST_SELECT_ITEM,
            family: "command",
            room: "workspace.tasks",
            semanticKind: "semantic",
            recordable: true,
            replayable: true
        });
        expect(records[0].raw.body).toMatchObject({
            name: LIST_SELECT_ITEM,
            family: "command",
            room: "workspace.tasks",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                itemId: "bravo"
            }
        });
        expect(records[1]).toMatchObject({
            phase: "send",
            normalizedName: LIST_UPDATE_ITEM,
            family: "command",
            room: "workspace.tasks",
            semanticKind: "semantic",
            recordable: true,
            replayable: true
        });
        expect(records[1].raw.body).toMatchObject({
            name: LIST_UPDATE_ITEM,
            family: "command",
            room: "workspace.tasks",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                itemId: "bravo",
                patch: {
                    data: {
                        checked: true
                    }
                }
            }
        });
        expect(records[2]).toMatchObject({
            phase: "send",
            normalizedName: LIST_MOVE_ITEM,
            family: "command",
            room: "workspace.tasks",
            semanticKind: "semantic",
            recordable: true,
            replayable: true
        });
        expect(records[2].raw.body).toMatchObject({
            name: LIST_MOVE_ITEM,
            family: "command",
            room: "workspace.tasks",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                sourceItemId: "alpha",
                targetItemId: "charlie",
                position: "before"
            }
        });
        expect(list.getSelectedItemId()).toBe("bravo");
        expect(list.getItemDescriptors().map((item) => item.id)).toEqual([
            "bravo",
            "alpha",
            "charlie"
        ]);

        list.setItems(["alpha", "bravo", "charlie"]);
        list.selectItemById("alpha");
        bus.setRecorderConfig({
            enabled: false
        });

        let result = await replayBusRecords(bus, records);
        flushBus(bus);

        expect(result.ok).toBe(true);
        expect(result.preflight.ok).toBe(true);
        expect(result.preflight.skipped).toEqual([]);
        expect(result.preflight.replayableCount).toBe(3);
        expect(result.replayedNames).toEqual([
            LIST_SELECT_ITEM,
            LIST_UPDATE_ITEM,
            LIST_MOVE_ITEM
        ]);
        expect(result.preflight.routeDiagnostics.map((entry) => entry.routeSummary.owner)).toEqual([
            target,
            target,
            target
        ]);
        expect(list.getSelectedItemId()).toBe("bravo");
        expect(list.getItemDescriptorById("bravo").data).toEqual({
            checked: true
        });
        expect(list.getItemDescriptors().map((item) => item.id)).toEqual([
            "bravo",
            "alpha",
            "charlie"
        ]);
    });

    it("records and replays html surface selection intents without iframe pointer noise", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let target = {
            pluginId: "HtmlSurface",
            instanceId: "pageSurface"
        };
        let initialHtml = [
            '<main>',
            '  <section data-ym-node-id="intro">Intro</section>',
            '  <section data-ym-node-id="hero">Hero</section>',
            '</main>'
        ].join("");
        let surface = new HtmlSurface({
            documentHtml: initialHtml,
            selectedNodeId: "intro",
            viewportId: "preview",
            resourceUri: "page:/landing"
        });

        surface.setRuntimeContract({
            ...target,
            room: "workspace.page.surface"
        });
        registerRuntimeParticipant(bus, new HtmlSurfaceTransportAdapter(surface));

        expect(surface.requestSelectNode("hero")).toBe(true);
        expect(surface.requestPatchNodeAttributes("hero", {
            set: {
                "data-component": "promo"
            },
            remove: []
        })).toBe(true);
        expect(surface.requestClearSelection()).toBe(true);
        flushBus(bus);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => record.normalizedName)).toEqual([
            HTML_SURFACE_SELECT_NODE,
            HTML_SURFACE_PATCH_NODE_ATTRIBUTES,
            HTML_SURFACE_CLEAR_SELECTION
        ]);
        expect(records[0]).toMatchObject({
            phase: "send",
            normalizedName: HTML_SURFACE_SELECT_NODE,
            family: "command",
            room: "workspace.page.surface",
            semanticKind: "semantic",
            recordable: true,
            replayable: true
        });
        expect(records[0].raw.body).toMatchObject({
            name: HTML_SURFACE_SELECT_NODE,
            family: "command",
            room: "workspace.page.surface",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                nodeId: "hero",
                viewportId: "preview",
                resourceUri: "page:/landing"
            }
        });
        expect(records[1]).toMatchObject({
            phase: "send",
            normalizedName: HTML_SURFACE_PATCH_NODE_ATTRIBUTES,
            family: "command",
            room: "workspace.page.surface",
            semanticKind: "semantic",
            recordable: true,
            replayable: true
        });
        expect(records[1].raw.body).toMatchObject({
            name: HTML_SURFACE_PATCH_NODE_ATTRIBUTES,
            family: "command",
            room: "workspace.page.surface",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                nodeId: "hero",
                patch: {
                    set: {
                        "data-component": "promo"
                    },
                    remove: []
                },
                viewportId: "preview",
                resourceUri: "page:/landing"
            }
        });
        expect(records[2]).toMatchObject({
            phase: "send",
            normalizedName: HTML_SURFACE_CLEAR_SELECTION,
            family: "command",
            room: "workspace.page.surface",
            semanticKind: "semantic",
            recordable: true,
            replayable: true
        });
        expect(records[2].raw.body).toMatchObject({
            name: HTML_SURFACE_CLEAR_SELECTION,
            family: "command",
            room: "workspace.page.surface",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                viewportId: "preview",
                resourceUri: "page:/landing"
            }
        });
        expect(surface.getSelectedNodeId()).toBe(null);

        bus.setRecorderConfig({
            enabled: false
        });
        surface.setDocumentHtml(initialHtml);
        surface.selectNodeById("intro");

        let result = await replayBusRecords(bus, records);
        flushBus(bus);

        expect(result.ok).toBe(true);
        expect(result.preflight.ok).toBe(true);
        expect(result.preflight.skipped).toEqual([]);
        expect(result.preflight.replayableCount).toBe(3);
        expect(result.replayedNames).toEqual([
            HTML_SURFACE_SELECT_NODE,
            HTML_SURFACE_PATCH_NODE_ATTRIBUTES,
            HTML_SURFACE_CLEAR_SELECTION
        ]);
        expect(result.preflight.routeDiagnostics.map((entry) => entry.routeSummary.owner)).toEqual([
            target,
            target,
            target
        ]);
        expect(surface.getSelectedNodeId()).toBe(null);
        expect(surface.getNodeDescriptorById("hero").attributes["data-component"]).toBe("promo");
    });

    it("records and replays tree selection, toggle, and update intents", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let tree = new Tree({
            nodes: [{
                id: "root",
                label: "Root",
                children: [{
                    id: "child",
                    label: "Child"
                }]
            }]
        });
        let target = {
            pluginId: "Tree",
            instanceId: "projectTree"
        };

        tree.setRuntimeContract({
            ...target,
            room: "workspace.tree"
        });
        registerRuntimeParticipant(bus, new TreeTransportAdapter(tree));

        expect(tree.requestToggleNode("root")).toBe(true);
        expect(tree.requestSelectNode("child")).toBe(true);
        expect(tree.requestUpdateNode("child", {
            data: {
                checked: true
            }
        })).toBe(true);
        flushBus(bus);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => record.normalizedName)).toEqual([
            TREE_TOGGLE_NODE,
            TREE_SELECT_NODE,
            TREE_UPDATE_NODE
        ]);
        expect(records[0]).toMatchObject({
            phase: "send",
            normalizedName: TREE_TOGGLE_NODE,
            family: "command",
            room: "workspace.tree",
            semanticKind: "semantic",
            recordable: true,
            replayable: true
        });
        expect(records[0].raw.body).toMatchObject({
            name: TREE_TOGGLE_NODE,
            family: "command",
            room: "workspace.tree",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                nodeId: "root"
            }
        });
        expect(records[1].raw.body).toMatchObject({
            name: TREE_SELECT_NODE,
            family: "command",
            room: "workspace.tree",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                nodeId: "child"
            }
        });
        expect(records[2].raw.body).toMatchObject({
            name: TREE_UPDATE_NODE,
            family: "command",
            room: "workspace.tree",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                nodeId: "child",
                patch: {
                    data: {
                        checked: true
                    }
                }
            }
        });
        expect(tree.getVisibleNodeDescriptors().map((node) => node.id)).toEqual([
            "root",
            "child"
        ]);
        expect(tree.getSelectedNodeId()).toBe("child");
        expect(tree.getNodeDescriptorById("child").data).toEqual({
            checked: true
        });

        tree.setNodes([{
            id: "root",
            label: "Root",
            children: [{
                id: "child",
                label: "Child"
            }]
        }]);
        tree.selectNodeById("root");
        bus.setRecorderConfig({
            enabled: false
        });

        let result = await replayBusRecords(bus, records);
        flushBus(bus);

        expect(result.ok).toBe(true);
        expect(result.preflight.ok).toBe(true);
        expect(result.preflight.skipped).toEqual([]);
        expect(result.preflight.replayableCount).toBe(3);
        expect(result.replayedNames).toEqual([
            TREE_TOGGLE_NODE,
            TREE_SELECT_NODE,
            TREE_UPDATE_NODE
        ]);
        expect(result.preflight.routeDiagnostics.map((entry) => entry.routeSummary.owner)).toEqual([
            target,
            target,
            target
        ]);
        expect(tree.getVisibleNodeDescriptors().map((node) => node.id)).toEqual([
            "root",
            "child"
        ]);
        expect(tree.getSelectedNodeId()).toBe("child");
        expect(tree.getNodeDescriptorById("child").data).toEqual({
            checked: true
        });
    });

    it("records and replays table selection and cell update intents", async () => {
        let bus = createRuntimeBusWithDefinitionPolicy();
        let table = new Table({
            columns: ["name", "done"],
            rows: [{
                id: "alpha",
                cells: {
                    name: "Alpha",
                    done: false
                }
            }]
        });
        let target = {
            pluginId: "Table",
            instanceId: "projectTable"
        };

        table.setRuntimeContract({
            ...target,
            room: "workspace.table"
        });
        registerRuntimeParticipant(bus, new TableTransportAdapter(table));

        expect(table.requestSelectCell("alpha", "done")).toBe(true);
        expect(table.requestUpdateCell("alpha", "done", true)).toBe(true);
        flushBus(bus);

        let records = bus.getRecordReplayLog() || [];
        expect(records.map((record) => record.normalizedName)).toEqual([
            TABLE_SELECT_CELL,
            TABLE_UPDATE_CELL
        ]);
        expect(records[0]).toMatchObject({
            phase: "send",
            normalizedName: TABLE_SELECT_CELL,
            family: "command",
            room: "workspace.table",
            semanticKind: "semantic",
            recordable: true,
            replayable: true
        });
        expect(records[0].raw.body).toMatchObject({
            name: TABLE_SELECT_CELL,
            family: "command",
            room: "workspace.table",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                rowId: "alpha",
                columnId: "done"
            }
        });
        expect(records[1].raw.body).toMatchObject({
            name: TABLE_UPDATE_CELL,
            family: "command",
            room: "workspace.table",
            semantic: "semantic",
            meta: {
                target: target,
                source: target,
                rowId: "alpha",
                columnId: "done",
                value: true
            }
        });
        expect(table.getSelectedCell()).toEqual({
            rowId: "alpha",
            columnId: "done"
        });
        expect(table.getCellDescriptor("alpha", "done").value).toBe(true);

        table.clearSelection();
        table.updateCellById("alpha", "done", false);
        bus.setRecorderConfig({
            enabled: false
        });

        let result = await replayBusRecords(bus, records);
        flushBus(bus);

        expect(result.ok).toBe(true);
        expect(result.preflight.ok).toBe(true);
        expect(result.preflight.skipped).toEqual([]);
        expect(result.preflight.replayableCount).toBe(2);
        expect(result.replayedNames).toEqual([
            TABLE_SELECT_CELL,
            TABLE_UPDATE_CELL
        ]);
        expect(result.preflight.routeDiagnostics.map((entry) => entry.routeSummary.owner)).toEqual([
            target,
            target
        ]);
        expect(table.getSelectedCell()).toEqual({
            rowId: "alpha",
            columnId: "done"
        });
        expect(table.getCellDescriptor("alpha", "done").value).toBe(true);
    });

});
