import {describe, expect, it} from "vitest";
import {createBootstrapDebugApi} from "../../src/bootstrap/YoomountCompositionRoot.js";
import * as busApi from "../../src/public/bus.js";
import * as componentsApi from "../../src/public/components.js";

describe("public runtime command API", () => {

    it("exports task runtime message names and helpers through the components namespace", () => {
        expect(componentsApi.TASK_RUNTIME_INTENTS.RUN_TASK).toBe(componentsApi.TASK_RUNTIME_RUN_TASK);
        expect(componentsApi.TASK_RUNTIME_INTENTS.CANCEL_TASK).toBe(componentsApi.TASK_RUNTIME_CANCEL_TASK);
        expect(componentsApi.TASK_RUNTIME_FACTS.TASK_COMPLETED).toBe(componentsApi.TASK_RUNTIME_TASK_COMPLETED);

        expect(componentsApi.resolveTaskRuntimeMessageDescriptor(componentsApi.TASK_RUNTIME_RUN_TASK))
            .toMatchObject({
                family: "command",
                semantic: "semantic",
                recordable: true,
                replayable: true
            });
        expect(componentsApi.resolveTaskRuntimeMessageDescriptor(componentsApi.TASK_RUNTIME_TASK_COMPLETED))
            .toMatchObject({
                family: "fact",
                semantic: "semantic"
            });

        expect(componentsApi.createTaskRuntimeJobMessage(componentsApi.TASK_RUNTIME_RUN_TASK, {
            target: {
                pluginId: "TaskRuntime",
                instanceId: "tasks-main"
            }
        })).toMatchObject({
            head: "job",
            body: {
                name: componentsApi.TASK_RUNTIME_RUN_TASK,
                family: "command",
                semantic: "semantic",
                transient: false,
                meta: {
                    target: {
                        pluginId: "TaskRuntime",
                        instanceId: "tasks-main"
                    }
                }
            }
        });
    });

    it("exports editor undo runtime message names and helpers through the components namespace", () => {
        expect(componentsApi.EDITOR_UNDO_INTENTS.CAPTURE_SNAPSHOT)
            .toBe(componentsApi.EDITOR_UNDO_CAPTURE_SNAPSHOT);
        expect(componentsApi.EDITOR_UNDO_INTENTS.UNDO).toBe(componentsApi.EDITOR_UNDO_UNDO);
        expect(componentsApi.EDITOR_UNDO_INTENTS.REDO).toBe(componentsApi.EDITOR_UNDO_REDO);
        expect(componentsApi.EDITOR_UNDO_FACTS.SNAPSHOT_CAPTURED)
            .toBe(componentsApi.EDITOR_UNDO_SNAPSHOT_CAPTURED);

        expect(componentsApi.resolveEditorUndoMessageDescriptor(componentsApi.EDITOR_UNDO_UNDO))
            .toMatchObject({
                family: "command",
                semantic: "semantic",
                recordable: true,
                replayable: true
            });
        expect(componentsApi.resolveEditorUndoMessageDescriptor(componentsApi.EDITOR_UNDO_UNDO_APPLIED))
            .toMatchObject({
                family: "fact",
                semantic: "semantic"
            });

        expect(componentsApi.createEditorUndoJobMessage(componentsApi.EDITOR_UNDO_UNDO, {
            target: {
                pluginId: "EditorUndoRuntime",
                instanceId: "undo-main"
            },
            contextId: "ctx-main"
        })).toMatchObject({
            head: "job",
            body: {
                name: componentsApi.EDITOR_UNDO_UNDO,
                family: "command",
                semantic: "semantic",
                transient: false,
                meta: {
                    target: {
                        pluginId: "EditorUndoRuntime",
                        instanceId: "undo-main"
                    },
                    contextId: "ctx-main"
                }
            }
        });
    });

    it("exposes the same runtime command API through bootstrap debug components namespace", () => {
        let api = createBootstrapDebugApi();

        expect(api.components).toBe(componentsApi);
        expect(api.bus).toBe(busApi);
        expect(api.components.TASK_RUNTIME_RUN_TASK).toBe("TASK_RUNTIME_RUN_TASK");
        expect(api.components.EDITOR_UNDO_UNDO).toBe("EDITOR_UNDO_UNDO");
        expect(api.components.PALETTES_MOVE_SLOT).toBe("PALETTES_MOVE_SLOT");
        expect(api.components.PALETTES_TRANSFER_SLOT).toBe("PALETTES_TRANSFER_SLOT");
        expect(api.components.PALETTES_SELECT_SLOT).toBe("PALETTES_SELECT_SLOT");
        expect(api.components.PALETTES_TOGGLE_SLOT_SELECTION).toBe("PALETTES_TOGGLE_SLOT_SELECTION");
        expect(api.components.PALETTES_SET_SIZE_MODE).toBe("PALETTES_SET_SIZE_MODE");
        expect(api.components.PALETTES_RESIZE_SLOT).toBe("PALETTES_RESIZE_SLOT");
        expect(api.components.PALETTES_RESIZE_PANEL).toBe("PALETTES_RESIZE_PANEL");
        expect(api.components.PALETTES_INTENTS.RESIZE_SLOT).toBe("PALETTES_RESIZE_SLOT");
        expect(api.components.PALETTES_INTENTS.RESIZE_PANEL).toBe("PALETTES_RESIZE_PANEL");
        expect(api.components.PALETTES_INTENTS.TRANSFER_SLOT).toBe("PALETTES_TRANSFER_SLOT");
        expect(api.components.DND_CAPABILITY_TYPES.DRAGGABLE).toBe("draggable");
        expect(api.components.DockItemDraggableProgram.prototype).toBeInstanceOf(api.components.DraggableProgram);
        expect(api.components.DockAreaDropZone.prototype).toBeInstanceOf(api.components.DropZoneProgram);
        expect(typeof api.components.createDndDraggableCapability).toBe("function");
        expect(api.components.DND_TEMPLATE_DIAGNOSTIC_CODES.DROPZONE_PROGRAM_NOT_FOUND)
            .toBe("DND_DROPZONE_PROGRAM_NOT_FOUND");
        expect(typeof api.components.createDndTemplateDiagnostics).toBe("function");
        expect(api.components.SPLIT_PANE_RESIZE).toBe("SPLIT_PANE_RESIZE");
        expect(api.components.SPLIT_PANE_SET_ORIENTATION).toBe("SPLIT_PANE_SET_ORIENTATION");
        expect(api.components.SPLIT_PANE_INSERT_PANE).toBe("SPLIT_PANE_INSERT_PANE");
        expect(api.components.SPLIT_PANE_REMOVE_PANE).toBe("SPLIT_PANE_REMOVE_PANE");
        expect(api.components.SPLIT_PANE_INTENTS.RESIZE).toBe("SPLIT_PANE_RESIZE");
        expect(api.components.SPLIT_PANE_INTENTS.INSERT_PANE).toBe("SPLIT_PANE_INSERT_PANE");
        expect(api.components.SPLIT_PANE_INTENTS.REMOVE_PANE).toBe("SPLIT_PANE_REMOVE_PANE");
        expect(api.components.SPLIT_PANE_DEFAULT_MIN_START_SIZE_PX).toBe(80);
        expect(api.components.SPLIT_PANE_DEFAULT_MIN_END_SIZE_PX).toBe(80);
        expect(api.components.SPLIT_PANE_DEFAULT_MAX_START_SIZE_PX).toBe(null);
        expect(api.components.SPLIT_PANE_PANE_ROLE_PREFIX).toBe("pane:");
        expect(typeof api.components.normalizeSplitPanePrimarySizePx).toBe("function");
        expect(typeof api.components.toSplitPanePaneRole).toBe("function");
        expect(api.components.EXTERNAL_PLUGIN_HOST_HIDDEN_BINDING_MODES.KEEP_BOUND).toBe("keep-bound");
        expect(api.components.EXTERNAL_PLUGIN_HOST_HIDDEN_BINDING_MODES.DETACH).toBe("detach");
        expect(api.components.INSTRUMENTS_SELECT_ITEM).toBe("INSTRUMENTS_SELECT_ITEM");
        expect(api.components.INSTRUMENTS_MOVE_ITEM).toBe("INSTRUMENTS_MOVE_ITEM");
        expect(api.components.LIST_SELECT_ITEM).toBe("LIST_SELECT_ITEM");
        expect(api.components.LIST_MOVE_ITEM).toBe("LIST_MOVE_ITEM");
        expect(api.components.LIST_UPDATE_ITEM).toBe("LIST_UPDATE_ITEM");
        expect(api.components.LIST_INTENTS.SELECT_ITEM).toBe("LIST_SELECT_ITEM");
        expect(api.components.LIST_INTENTS.UPDATE_ITEM).toBe("LIST_UPDATE_ITEM");
        expect(api.components.LIST_DISPLAY_MODE_LIST).toBe("list");
        expect(api.components.LIST_DISPLAY_MODE_DROPDOWN).toBe("dropdown");
        expect(api.components.normalizeListDisplayMode("dropdown")).toBe("dropdown");
        expect(api.components.normalizeListDisplayMode("unknown")).toBe("list");
        expect(typeof api.components.resolveComponentStateConfig).toBe("function");
        expect(typeof api.components.createSparseStateConfig).toBe("function");
        expect(api.components.pickComponentStatePatch({
            value: 0,
            disabled: false
        }, ["value", "disabled"])).toEqual({
            value: 0,
            disabled: false
        });
        expect(api.components.normalizeComponentRangeValue(150, {
            min: 0,
            max: 100
        })).toBe(100);
        expect(api.components.TREE_SELECT_NODE).toBe("TREE_SELECT_NODE");
        expect(api.components.TREE_TOGGLE_NODE).toBe("TREE_TOGGLE_NODE");
        expect(api.components.TREE_UPDATE_NODE).toBe("TREE_UPDATE_NODE");
        expect(api.components.TREE_INTENTS.SELECT_NODE).toBe("TREE_SELECT_NODE");
        expect(api.components.TREE_INTENTS.TOGGLE_NODE).toBe("TREE_TOGGLE_NODE");
        expect(api.components.TABLE_SELECT_CELL).toBe("TABLE_SELECT_CELL");
        expect(api.components.TABLE_UPDATE_CELL).toBe("TABLE_UPDATE_CELL");
        expect(api.components.TABLE_INTENTS.SELECT_CELL).toBe("TABLE_SELECT_CELL");
        expect(api.components.TABLE_INTENTS.UPDATE_CELL).toBe("TABLE_UPDATE_CELL");
        expect(typeof api.components.createHtmlSurfaceNodeDescriptor).toBe("function");
        expect(api.components.normalizeHtmlSurfaceAllowScripts(true)).toBe(true);
        expect(api.components.normalizeHtmlSurfaceAllowScripts("true")).toBe(false);
        expect(api.components.HTML_SURFACE_PATCH_NODE_ATTRIBUTES).toBe("HTML_SURFACE_PATCH_NODE_ATTRIBUTES");
        expect(api.components.HTML_SURFACE_COMMANDS.PATCH_NODE_ATTRIBUTES).toBe("HTML_SURFACE_PATCH_NODE_ATTRIBUTES");
        expect(typeof api.components.HtmlSnippet).toBe("function");
        expect(api.components.normalizeHtmlSnippetLabel("  Snippet  ")).toBe("Snippet");
        expect(api.components.normalizeHtmlSurfaceAttributeName("data-component")).toBe("data-component");
        expect(api.components.normalizeHtmlSurfaceAttributeName("data-ym-node-id")).toBe(null);
        expect(api.components.normalizeHtmlSurfaceAttributePatch({
            set: {
                "data-component": "promo"
            },
            remove: ["class"]
        })).toEqual({
            set: {
                "data-component": "promo"
            },
            remove: ["class"]
        });
        expect(typeof api.components.HtmlSelectionInspector).toBe("function");
        expect(typeof api.components.normalizeHtmlSelectionDescriptor).toBe("function");
        expect(api.components.normalizeHtmlSelectionAttributeControls([
            "data-component",
            "data-source"
        ])).toEqual([{
            attribute: "data-component",
            label: "data-component",
            type: "text"
        }, {
            attribute: "data-source",
            label: "data-source",
            type: "text"
        }]);
        expect(api.components.createHtmlSelectionAttributeControlsPatch([
            "data-component",
            "data-source"
        ], {
            "data-component": "feature-list",
            "data-source": ""
        })).toEqual({
            set: {
                "data-component": "feature-list"
            },
            remove: ["data-source"]
        });
        expect(api.components.normalizeHtmlSelectionSurfaceTarget({
            pluginId: "PagePreviewSurface",
            instanceId: "pagePreviewSurface"
        })).toEqual({
            pluginId: "PagePreviewSurface",
            instanceId: "pagePreviewSurface"
        });
        expect(api.components.TABBED_PANE_CLOSE_MODE_CLOSABLE).toBe("closable");
        expect(api.components.TABBED_PANE_CLOSE_MODE_LOCKED).toBe("locked");
        expect(api.components.TABBED_PANE_CLOSE_MODES.CLOSABLE).toBe("closable");
        expect(api.components.TABBED_PANE_CLOSE_MODES.LOCKED).toBe("locked");
        expect(api.components.TABBED_PANE_DEFAULT_CLOSE_MODE).toBe("closable");
        expect(api.components.normalizeTabbedPaneCloseMode("locked")).toBe("locked");
        expect(api.components.normalizeTabbedPaneCloseMode("unknown")).toBe("closable");
        expect(typeof api.bus.DomBoundExternalPlugin).toBe("function");
        expect(typeof api.bus.DomBoundExternalPlugin.prototype.getInstanceId).toBe("function");
        expect(typeof api.bus.DomBoundExternalPlugin.prototype.getRuntimeRoom).toBe("function");
        expect(typeof api.bus.DomBoundExternalPlugin.prototype.normalizeTransportDescriptors).toBe("function");
        expect(typeof api.bus.DomBoundExternalPlugin.prototype.getOwnerContextValue).toBe("function");
        expect(typeof api.bus.DomBoundExternalPlugin.prototype.createOwnerContextMeta).toBe("function");
        expect(typeof api.bus.DomBoundExternalPlugin.prototype.createCommandMeta).toBe("function");
        expect(typeof api.bus.DomBoundExternalPlugin.prototype.getMessageMetaValue).toBe("function");
        expect(typeof api.bus.DomBoundExternalPlugin.prototype.publishFact).toBe("function");
        expect(typeof api.bus.DomBoundExternalPlugin.prototype.publishOwnerContextFact).toBe("function");
        expect(typeof api.bus.DomBoundExternalPlugin.prototype.sendCommand).toBe("function");
        expect(typeof api.bus.DomBoundExternalPlugin.prototype.sendCommandTo).toBe("function");
        expect(api.bus.createExternalRuntimeMessage("PLUGIN_READY", {
            ok: true
        })).toEqual({
            head: "job",
            body: {
                name: "PLUGIN_READY",
                meta: {
                    ok: true
                }
            }
        });
        expect(api.bus.createExternalRuntimeMessage("PLUGIN_READY", {
            ok: true
        }, {
            family: "fact",
            room: "workspace.external",
            semantic: "semantic",
            transient: true
        })).toEqual({
            head: "job",
            body: {
                name: "PLUGIN_READY",
                meta: {
                    ok: true
                },
                family: "fact",
                room: "workspace.external",
                semantic: "semantic",
                transient: true
            }
        });
        expect(typeof api.components.createTaskRuntimeJobMessage).toBe("function");
        expect(typeof api.components.createEditorUndoJobMessage).toBe("function");
        expect(typeof api.components.createPalettesIntentJobMessage).toBe("function");
        expect(typeof api.components.createSplitPaneIntentJobMessage).toBe("function");
        expect(typeof api.components.createInstrumentsIntentJobMessage).toBe("function");
        expect(typeof api.components.createListIntentJobMessage).toBe("function");
        expect(typeof api.components.createTreeIntentJobMessage).toBe("function");
        expect(typeof api.components.createTableIntentJobMessage).toBe("function");
        expect(typeof api.components.createTabbedPaneIntentJobMessage).toBe("function");
        expect(typeof api.components.resolvePalettesIntentDescriptor).toBe("function");
        expect(typeof api.components.resolveSplitPaneIntentDescriptor).toBe("function");
        expect(typeof api.components.resolveInstrumentsIntentDescriptor).toBe("function");
        expect(typeof api.components.resolveListIntentDescriptor).toBe("function");
        expect(typeof api.components.resolveTreeIntentDescriptor).toBe("function");
        expect(typeof api.components.resolveTableIntentDescriptor).toBe("function");
        expect(typeof api.components.normalizeListItem).toBe("function");
        expect(typeof api.components.normalizeListItemPatch).toBe("function");
        expect(typeof api.components.normalizeTreeNode).toBe("function");
        expect(typeof api.components.normalizeTreeNodePatch).toBe("function");
        expect(typeof api.components.normalizeTableColumn).toBe("function");
        expect(typeof api.components.normalizeTableRow).toBe("function");
    });

    it("exports external plugin host visibility commands through the bus namespace", () => {
        expect(busApi.EXTERNAL_PLUGIN_HOST_SHOW).toBe("EXTERNAL_PLUGIN_HOST_SHOW");
        expect(busApi.EXTERNAL_PLUGIN_HOST_HIDE).toBe("EXTERNAL_PLUGIN_HOST_HIDE");
        expect(busApi.EXTERNAL_PLUGIN_HOST_TOGGLE).toBe("EXTERNAL_PLUGIN_HOST_TOGGLE");
        expect(busApi.isExternalPluginHostVisibilityMessageName(busApi.EXTERNAL_PLUGIN_HOST_SHOW)).toBe(true);

        expect(busApi.resolvePlatformUiMessageDescriptor(busApi.EXTERNAL_PLUGIN_HOST_TOGGLE)).toMatchObject({
            family: "platform-ui",
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });

        expect(busApi.createPlatformUiJobMessage(busApi.EXTERNAL_PLUGIN_HOST_TOGGLE, {
            target: {
                pluginId: "ExternalPluginHost",
                instanceId: "react-widget-host"
            }
        }, {
            room: "workspace.widgets"
        })).toMatchObject({
            head: "job",
            body: {
                name: busApi.EXTERNAL_PLUGIN_HOST_TOGGLE,
                family: "platform-ui",
                room: "workspace.widgets",
                semantic: "semantic",
                transient: false,
                meta: {
                    target: {
                        pluginId: "ExternalPluginHost",
                        instanceId: "react-widget-host"
                    }
                }
            }
        });
    });

});
