import DropZoneProgram from "./DropZoneProgram";
import {TABBED_PANE_MOVE_TAB} from "../components/TabbedPaneIntentNames";
import {resolveSplitPanePaneIdFromRole} from "../components/SplitPaneModel";

export default class TabContainerDropZone extends DropZoneProgram {

    constructor(threshold = 0.3) {
        super(threshold, "horizontal");
    }

    getAcceptable() {
        return ["Tab"];
    }

    normalizeTabIndex(component, index) {
        let tabs = component != null && typeof component.getTabs === "function"
            ? component.getTabs()
            : [];
        if (!Number.isInteger(index) || tabs.length < 1) {
            return -1;
        }
        if (index < 0 || index >= tabs.length) {
            return -1;
        }
        return index;
    }

    normalizeTransferIndex(component, index) {
        let tabs = component != null && typeof component.getTabs === "function"
            ? component.getTabs()
            : [];
        if (!Number.isInteger(index)) {
            return -1;
        }
        if (index < 0) {
            return 0;
        }
        if (index > tabs.length) {
            return tabs.length;
        }
        return index;
    }

    resolveContextId(tabContainer, draggableComponent) {
        if (tabContainer != null && typeof tabContainer.getTabContextId === "function") {
            let contextId = tabContainer.getTabContextId(draggableComponent);
            if (typeof contextId === "string" && contextId.length > 0) {
                return contextId;
            }
        }
        return draggableComponent != null && typeof draggableComponent.getId === "function"
            ? draggableComponent.getId()
            : null;
    }

    resolveTabbedPane(tabContainer) {
        let parent = tabContainer != null && typeof tabContainer.getParent === "function"
            ? tabContainer.getParent()
            : null;
        return parent != null
            && typeof parent.requestMoveContextToAdjacentGroup === "function"
            && typeof parent.canMoveContextToAdjacentGroup === "function"
            ? parent
            : null;
    }

    preserveTabStripScroll(tabContainer) {
        let ui = tabContainer != null && typeof tabContainer.getUI === "function"
            ? tabContainer.getUI()
            : null;
        return ui != null && typeof ui.preserveOverflowScrollOnNextRefresh === "function"
            ? ui.preserveOverflowScrollOnNextRefresh(tabContainer)
            : false;
    }

    clearTabStripScrollPreservation(tabContainer) {
        let ui = tabContainer != null && typeof tabContainer.getUI === "function"
            ? tabContainer.getUI()
            : null;
        return ui != null && typeof ui.clearOverflowScrollPreservation === "function"
            ? ui.clearOverflowScrollPreservation(tabContainer)
            : false;
    }

    resolveTabStripElement(tabContainer) {
        let element = tabContainer != null && typeof tabContainer.getRoleTarget === "function"
            ? tabContainer.getRoleTarget("tabs")
            : null;
        return element instanceof Element ? element : null;
    }

    resolveGhostElement(ghost, role = "tabs") {
        if (ghost == null || typeof ghost !== "object") {
            return null;
        }
        let candidates = [ghost[role], ghost.draggable, ghost.default];
        for (let i = 0; i < candidates.length; i++) {
            if (candidates[i] instanceof Element) {
                return candidates[i];
            }
        }
        return null;
    }

    preserveGhostTabPosition(tabContainer, contextId, ghost, role = "tabs", targetIndex = null) {
        if (typeof contextId !== "string" || contextId.length < 1) {
            return false;
        }

        let tabStripElement = this.resolveTabStripElement(tabContainer);
        let ghostElement = this.resolveGhostElement(ghost, role);
        if (!(tabStripElement instanceof Element)
            || !(ghostElement instanceof Element)
            || !tabStripElement.contains(ghostElement)) {
            return false;
        }

        let ui = tabContainer != null && typeof tabContainer.getUI === "function"
            ? tabContainer.getUI()
            : null;
        if (ui == null || typeof ui.preserveOverflowTabPositionOnNextRefresh !== "function") {
            return false;
        }

        let stripRect = tabStripElement.getBoundingClientRect();
        let ghostRect = ghostElement.getBoundingClientRect();
        return ui.preserveOverflowTabPositionOnNextRefresh(
            tabContainer,
            contextId,
            ghostRect.left - stripRect.left,
            targetIndex
        );
    }

    resolveTabbedPanePaneId(tabbedPane, splitPane = null) {
        let role = tabbedPane != null && typeof tabbedPane.getRole === "function"
            ? tabbedPane.getRole()
            : null;
        let paneId = resolveSplitPanePaneIdFromRole(role);
        if (paneId != null) {
            return paneId;
        }

        if (splitPane == null
            || typeof splitPane.getPaneIds !== "function"
            || typeof splitPane.getPaneComponents !== "function") {
            return null;
        }

        let paneIds = splitPane.getPaneIds();
        for (let i = 0; i < paneIds.length; i++) {
            let components = splitPane.getPaneComponents(paneIds[i]);
            if (components.indexOf(tabbedPane) !== -1) {
                return paneIds[i];
            }
        }
        return null;
    }

    resolveTransferOptions(sourceTabbedPane, targetTabbedPane, index) {
        let targetIndex = this.normalizeTransferIndex(
            targetTabbedPane != null && typeof targetTabbedPane.getTabContainer === "function"
                ? targetTabbedPane.getTabContainer()
                : null,
            index
        );
        if (targetIndex === -1) {
            return null;
        }

        let sourceSplitPane = sourceTabbedPane != null && typeof sourceTabbedPane.getParent === "function"
            ? sourceTabbedPane.getParent()
            : null;
        let targetSplitPane = targetTabbedPane != null && typeof targetTabbedPane.getParent === "function"
            ? targetTabbedPane.getParent()
            : null;
        let targetPaneId = this.resolveTabbedPanePaneId(targetTabbedPane, targetSplitPane || sourceSplitPane);
        let crossSplitTransfer = sourceSplitPane != null
            && targetSplitPane != null
            && sourceSplitPane !== targetSplitPane;
        if (targetPaneId == null && !crossSplitTransfer) {
            return null;
        }

        let options = {
            index: targetIndex,
            select: true
        };
        if (targetPaneId != null) {
            options.paneId = targetPaneId;
        }
        if (crossSplitTransfer) {
            options.targetTabbedPane = targetTabbedPane;
        }
        return options;
    }

    isSameContainerTabReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent) {
        let contextId = this.resolveContextId(toDropzoneComponent, draggableComponent);
        return draggableComponent != null
            && fromDropzoneComponent === toDropzoneComponent
            && toDropzoneComponent != null
            && typeof toDropzoneComponent.getTabIndexById === "function"
            && typeof toDropzoneComponent.moveTabToIndex === "function"
            && toDropzoneComponent.getTabIndexById(contextId) !== -1;
    }

    isAdjacentGroupTransfer(draggableComponent, fromDropzoneComponent, toDropzoneComponent, newIndex = 0) {
        if (draggableComponent == null
            || fromDropzoneComponent == null
            || toDropzoneComponent == null
            || fromDropzoneComponent === toDropzoneComponent) {
            return false;
        }

        let sourceTabbedPane = this.resolveTabbedPane(fromDropzoneComponent);
        let targetTabbedPane = this.resolveTabbedPane(toDropzoneComponent);
        let contextId = this.resolveContextId(fromDropzoneComponent, draggableComponent);
        let transferOptions = this.resolveTransferOptions(sourceTabbedPane, targetTabbedPane, newIndex);
        return sourceTabbedPane != null
            && targetTabbedPane != null
            && sourceTabbedPane !== targetTabbedPane
            && typeof sourceTabbedPane.getContextDescriptorById === "function"
            && sourceTabbedPane.getContextDescriptorById(contextId) != null
            && typeof targetTabbedPane.getContextDescriptorById === "function"
            && targetTabbedPane.getContextDescriptorById(contextId) == null
            && transferOptions != null
            && sourceTabbedPane.canMoveContextToAdjacentGroup(contextId, transferOptions);
    }

    dropCondition(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole
    ) {
        if (this.isSameContainerTabReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            const pane = toDropzoneComponent.getParent?.();
            if (pane?.canRequestRuntimeCommand?.(TABBED_PANE_MOVE_TAB) === false) return false;
            let targetIndex = this.normalizeTabIndex(toDropzoneComponent, newIndex);
            if (targetIndex === -1) {
                return false;
            }

            let contextId = toDropzoneComponent.getTabContextId(draggableComponent);
            return toDropzoneComponent.getTabIndexById(contextId) !== targetIndex;
        }

        return this.isAdjacentGroupTransfer(
            draggableComponent,
            fromDropzoneComponent,
            toDropzoneComponent,
            newIndex
        );
    }

    prepareDrop(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole,
        ghost
    ) {
        if (this.isSameContainerTabReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            let contextId = this.resolveContextId(toDropzoneComponent, draggableComponent);
            return this.preserveGhostTabPosition(toDropzoneComponent, contextId, ghost, newRole, newIndex);
        }

        if (this.isAdjacentGroupTransfer(draggableComponent, fromDropzoneComponent, toDropzoneComponent, newIndex)) {
            let contextId = this.resolveContextId(fromDropzoneComponent, draggableComponent);
            return this.preserveGhostTabPosition(toDropzoneComponent, contextId, ghost, newRole, newIndex);
        }

        return false;
    }

    drop(draggableComponent, fromDropzoneComponent, oldIndex, oldRole, toDropzoneComponent, newIndex, newRole) {
        if (this.isSameContainerTabReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            let targetIndex = this.normalizeTabIndex(toDropzoneComponent, newIndex);
            if (targetIndex === -1) {
                return false;
            }
            let contextId = toDropzoneComponent.getTabContextId(draggableComponent);
            let parent = toDropzoneComponent.getParent();
            let preserved = this.preserveTabStripScroll(toDropzoneComponent);
            let moved = parent != null && typeof parent.requestMoveContextToIndex === "function"
                ? parent.requestMoveContextToIndex(contextId, targetIndex)
                : toDropzoneComponent.moveTabToIndex(contextId, targetIndex);
            if (!moved && preserved) {
                this.clearTabStripScrollPreservation(toDropzoneComponent);
            }
            return moved;
        }

        if (!this.isAdjacentGroupTransfer(draggableComponent, fromDropzoneComponent, toDropzoneComponent, newIndex)) {
            return false;
        }

        let sourceTabbedPane = this.resolveTabbedPane(fromDropzoneComponent);
        let targetTabbedPane = this.resolveTabbedPane(toDropzoneComponent);
        let contextId = this.resolveContextId(fromDropzoneComponent, draggableComponent);
        let transferOptions = this.resolveTransferOptions(sourceTabbedPane, targetTabbedPane, newIndex);
        if (transferOptions == null) {
            return false;
        }

        let sourcePreserved = this.preserveTabStripScroll(fromDropzoneComponent);
        let targetPreserved = this.preserveTabStripScroll(toDropzoneComponent);
        let moved = sourceTabbedPane.requestMoveContextToAdjacentGroup(contextId, transferOptions);
        if (!moved) {
            if (sourcePreserved) {
                this.clearTabStripScrollPreservation(fromDropzoneComponent);
            }
            if (targetPreserved) {
                this.clearTabStripScrollPreservation(toDropzoneComponent);
            }
        }
        return moved;
    }

}
