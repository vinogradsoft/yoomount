import TabbedPane, {TABBED_PANE_CONTEXTS_CHANGED} from "./TabbedPane";
import {resolveSplitPanePaneIdFromRole} from "./SplitPaneModel";

function resolveContextCount(tabbedPane = null) {
    if (tabbedPane == null || typeof tabbedPane.getContextDescriptors !== "function") {
        return 0;
    }
    let descriptors = tabbedPane.getContextDescriptors();
    return Array.isArray(descriptors) ? descriptors.length : 0;
}

export default class SplitPaneTabGroupController {

    constructor(splitPane) {
        this.splitPane = splitPane;
        this.bindings = new Map();
        this.splitPane.addPropertyChangeListener(this, this.splitPane.contextSupport.COMPONENT_ADDED);
        this.splitPane.addPropertyChangeListener(this, this.splitPane.contextSupport.COMPONENT_REMOVED);
        this.sync();
    }

    destroy() {
        this.splitPane.removePropertyChangeListener(this);
        for (let tabbedPane of Array.from(this.bindings.keys())) {
            this.unbindTabbedPane(tabbedPane);
        }
        this.bindings.clear();
    }

    sync() {
        let children = typeof this.splitPane.getChildComponents === "function"
            ? this.splitPane.getChildComponents()
            : [];
        for (let i = 0; i < children.length; i++) {
            this.bindTabbedPane(children[i]);
        }
    }

    firePropertyChange(event) {
        let source = event.getSource();
        if (source === this.splitPane) {
            this.handleSplitPaneChange(event);
            return;
        }

        if (source instanceof TabbedPane) {
            this.handleTabbedPaneChange(source);
        }
    }

    handleSplitPaneChange(event) {
        let name = event.getPropertyName();
        if (name === this.splitPane.contextSupport.COMPONENT_ADDED) {
            this.bindTabbedPane(event.getNewValue());
        } else if (name === this.splitPane.contextSupport.COMPONENT_REMOVED) {
            this.unbindTabbedPane(event.getNewValue());
        }
    }

    bindTabbedPane(component) {
        if (!(component instanceof TabbedPane) || this.bindings.has(component)) {
            return false;
        }

        let paneId = this.resolvePaneId(component);
        if (paneId == null || !this.splitPane.hasPane(paneId)) {
            return false;
        }

        this.bindings.set(component, {
            paneId: paneId,
            contextCount: resolveContextCount(component)
        });
        component.addPropertyChangeListener(this, TABBED_PANE_CONTEXTS_CHANGED);
        return true;
    }

    unbindTabbedPane(component) {
        if (!(component instanceof TabbedPane) || !this.bindings.has(component)) {
            return false;
        }

        component.removePropertyChangeListener(this);
        this.bindings.delete(component);
        return true;
    }

    handleTabbedPaneChange(tabbedPane) {
        let binding = this.bindings.get(tabbedPane);
        if (binding == null) {
            return false;
        }

        let previousCount = binding.contextCount;
        let currentCount = resolveContextCount(tabbedPane);
        binding.contextCount = currentCount;

        if (previousCount > 0 && currentCount === 0) {
            return this.removeEmptyGroup(tabbedPane, binding.paneId);
        }
        return false;
    }

    removeEmptyGroup(tabbedPane, paneId) {
        if (this.splitPane.getPaneIds().length <= 1
            || tabbedPane.getParent() !== this.splitPane
            || resolveContextCount(tabbedPane) > 0) {
            return false;
        }

        let currentPaneId = this.resolvePaneId(tabbedPane);
        if (currentPaneId == null || currentPaneId !== paneId) {
            return false;
        }

        let paneComponents = this.splitPane.getPaneComponents(paneId);
        if (paneComponents.length !== 1 || paneComponents[0] !== tabbedPane) {
            return false;
        }

        this.splitPane.removeComponent(tabbedPane);
        return this.splitPane.requestRemovePane(paneId);
    }

    resolvePaneId(component) {
        return component != null && typeof component.getRole === "function"
            ? resolveSplitPanePaneIdFromRole(component.getRole())
            : null;
    }

}
