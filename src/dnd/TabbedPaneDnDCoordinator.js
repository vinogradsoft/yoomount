import DnDCoordinator from "./DnDCoordinator";
import DropSurface from "./DropSurface";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "./DnDConstants";
import {TABBED_PANE_MOVE_TAB} from "../components/TabbedPaneIntentNames";

function normalizeLabel(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

export default class TabbedPaneDnDCoordinator extends DnDCoordinator {

    getGroupId(component) {
        let componentId = component != null && typeof component.getId === "function"
            ? component.getId()
            : null;
        if (typeof componentId === "string" && componentId.length > 0) {
            return "tabbed-pane:" + componentId;
        }
        return "tabbed-pane:group";
    }

    getSurfaces(component) {
        if (component == null) {
            return [];
        }

        let groupId = this.getGroupId(component);
        let tabSpaceSelector = typeof component.getSelectorOfTabSpace === "function"
            ? component.getSelectorOfTabSpace()
            : null;
        let editorSelector = typeof component.getSelectorOfEditorSpace === "function"
            ? component.getSelectorOfEditorSpace()
            : null;

        return [
            new DropSurface({
                id: groupId + ":whole",
                ownerComponent: component,
                role: "whole",
                groupId: groupId,
                selector: "",
                feedbackLabel: "Tabbed pane",
                accept: (input) => this.acceptDrop(component, input.session),
                drop: (input) => this.performDrop(component, null, input.session)
            }),
            new DropSurface({
                id: groupId + ":tab-strip",
                ownerComponent: component,
                role: "tab-strip",
                groupId: groupId,
                selector: tabSpaceSelector,
                feedbackLabel: "Tabs",
                accept: (input) => this.acceptDrop(component, input.session),
                drop: (input) => this.performDrop(component, null, input.session)
            }),
            new DropSurface({
                id: groupId + ":workspace",
                ownerComponent: component,
                role: "workspace",
                groupId: groupId,
                selector: editorSelector,
                feedbackLabel: "Workspace",
                accept: (input) => this.acceptDrop(component, input.session),
                drop: (input) => this.performDrop(component, null, input.session)
            })
        ];
    }

    acceptDrop(component, session) {
        let payload = session != null ? session.payload : null;
        if (payload == null || typeof payload.type !== "string") {
            return {
                accepted: false,
                reason: "unsupported-type"
            };
        }

        if (payload.type === DND_CONTENT_TYPES.TAB_CONTEXT) {
            return {
                accepted: true,
                effect: DND_EFFECTS.MOVE
            };
        }

        if (payload.type === DND_CONTENT_TYPES.PLUGIN_SLOT) {
            return {
                accepted: true,
                effect: DND_EFFECTS.COPY
            };
        }

        return {
            accepted: false,
            reason: "unsupported-type"
        };
    }

    performDrop(component, surface, session) {
        if (component == null || session == null) {
            return {
                accepted: false,
                reason: "invalid-drop"
            };
        }

        let payload = session.payload;
        if (payload == null || typeof payload.type !== "string") {
            return {
                accepted: false,
                reason: "unsupported-type"
            };
        }

        if (payload.type === DND_CONTENT_TYPES.TAB_CONTEXT) {
            let sourceTabId = payload.data != null ? payload.data.contextId : null;
            if (typeof sourceTabId !== "string" || sourceTabId.length < 1) {
                return {
                    accepted: false,
                    reason: "invalid-source"
                };
            }

            let selectedTabId = typeof component.getActiveContextId === "function"
                ? component.getActiveContextId()
                : null;

            if (typeof selectedTabId !== "string" || selectedTabId.length < 1 || selectedTabId === sourceTabId) {
                return {
                    accepted: false,
                    reason: "same-source"
                };
            }

            let moved = typeof component.applyIntent === "function"
                ? component.applyIntent(TABBED_PANE_MOVE_TAB, {
                    sourceTabId: sourceTabId,
                    targetTabId: selectedTabId,
                    position: "before"
                })
                : false;

            return {
                accepted: moved,
                moved: moved,
                sourceTabId: sourceTabId,
                targetTabId: selectedTabId
            };
        }

        if (payload.type === DND_CONTENT_TYPES.PLUGIN_SLOT) {
            let data = payload.data != null && typeof payload.data === "object" ? payload.data : {};
            let label = normalizeLabel(data.label) || normalizeLabel(data.pluginName) || "Tab";
            let opened = typeof component.openTab === "function"
                ? component.openTab({
                    tab: null,
                    content: null,
                    select: true,
                    options: {
                        title: label,
                        contextData: {
                            sourceType: DND_CONTENT_TYPES.PLUGIN_SLOT,
                            pluginName: normalizeLabel(data.pluginName)
                        }
                    }
                })
                : null;

            return {
                accepted: opened != null && opened.tabId != null,
                opened: opened
            };
        }

        return {
            accepted: false,
            reason: "unsupported-type"
        };
    }

}
