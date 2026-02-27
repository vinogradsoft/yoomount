import Tab from "./Tab";

export default class TabbedPaneWorkspaceAdapter {

    constructor(tabbedPane, runtime, editorHostRuntime = null) {
        this.tabbedPane = tabbedPane;
        this.runtime = runtime;
        this.editorHostRuntime = editorHostRuntime;
    }

    openTab(input = {}) {
        let projectData = this.resolveProjectData(input.projectData);
        let label = this.resolveLabel(input.title);
        let tooltip = this.resolveTooltip(input.tooltip, label);
        let icon = this.resolveIcon(input.icon);

        let tab = new Tab();
        tab.setLabel(label);
        tab.setTooltipText(tooltip);
        tab.setIcon(icon);

        this.tabbedPane.addTo('tab', tab);
        let contextId = tab.getID();

        projectData.projectId = contextId;

        this.runtime.openContext({
            id: contextId,
            label: label,
            icon: icon,
            tooltip: tooltip,
            resourceRef: this.resolveNullable(projectData.resourceRef),
            stateRef: contextId,
            activeViewId: this.resolveNullable(input.editorType),
            disabled: false,
            dirty: false,
            activate: true
        });

        this.syncEditorHostContext(contextId);
        this.syncSelectionModel();
        return contextId;
    }

    closeTabByContextId(contextId) {
        let removed = this.removeTabComponentByContextId(contextId);
        if (removed == null) {
            return null;
        }

        this.runtime.closeContext(contextId);
        this.detachEditorHostContext(contextId);
        this.clearDisabledContext(contextId);
        this.syncEditorHostSelection();
        this.syncSelectionModel();
        return removed;
    }

    closeActiveTab() {
        let activeContextId = this.runtime.getActiveContextId();
        if (activeContextId == null) {
            return null;
        }
        return this.closeTabByContextId(activeContextId);
    }

    selectTabByContextId(contextId) {
        if (!this.runtime.selectContext(contextId)) {
            return false;
        }
        this.syncEditorHostSelection();
        this.syncSelectionModel();
        return true;
    }

    setSelectedTabByIndex(index) {
        if (index === -1) {
            this.runtime.clearActiveContext();
            this.syncEditorHostSelection();
            this.syncSelectionModel();
            return true;
        }

        let contextId = this.getContextIdByTabIndex(index);
        if (contextId == null) {
            return false;
        }

        return this.selectTabByContextId(contextId);
    }

    getSelectedContextId() {
        return this.runtime.getActiveContextId();
    }

    getSelectedTabIndex() {
        let activeContextId = this.runtime.getActiveContextId();
        if (activeContextId == null) {
            return -1;
        }
        return this.getTabIndexByContextId(activeContextId);
    }

    getTabIndexByContextId(contextId) {
        let tabs = this.tabbedPane.getTabs();
        return tabs.findIndex(tab => tab.getID() === contextId);
    }

    getContextIdByTabIndex(index) {
        let tabs = this.tabbedPane.getTabs();
        if (index < 0 || index >= tabs.length) {
            return null;
        }
        return tabs[index].getID();
    }

    setContextsDisabled(ids, disabled) {
        if (!Array.isArray(ids)) {
            return;
        }
        for (let i = 0; i < ids.length; i++) {
            let id = ids[i];
            this.runtime.setContextDisabled(id, disabled);
        }
    }

    isContextDisabled(contextId) {
        let context = this.runtime.getContext(contextId);
        if (context == null) {
            return false;
        }
        return !!context.disabled;
    }

    toTabDescriptors() {
        return this.runtime.toTabDescriptors();
    }

    syncEditorHostContext(contextId) {
        if (this.editorHostRuntime == null) {
            return;
        }
        let context = this.runtime.getContext(contextId);
        if (context == null) {
            return;
        }
        this.editorHostRuntime.attachContext(context);
        this.syncEditorHostSelection();
    }

    detachEditorHostContext(contextId) {
        if (this.editorHostRuntime == null) {
            return;
        }
        this.editorHostRuntime.detachContext(contextId);
    }

    syncEditorHostSelection() {
        if (this.editorHostRuntime == null) {
            return;
        }
        let activeContextId = this.runtime.getActiveContextId();
        if (activeContextId == null) {
            let previousActiveContextId = this.editorHostRuntime.getActiveContextId();
            if (previousActiveContextId != null) {
                this.editorHostRuntime.deactivate(previousActiveContextId);
            }
            return;
        }

        let context = this.runtime.getContext(activeContextId);
        if (context == null) {
            return;
        }
        this.editorHostRuntime.activate(context);
    }

    syncSelectionModel() {
        let selectedModel = this.tabbedPane.getSelectedModel();
        if (!selectedModel) {
            return;
        }

        let selectedIndex = this.getSelectedTabIndex();
        if (selectedIndex === -1) {
            if (selectedModel.isSelected()) {
                selectedModel.clearSelection();
            }
            return;
        }

        if (selectedModel.getSelectedIndex() !== selectedIndex) {
            selectedModel.setSelectedIndex(selectedIndex);
        }
    }

    removeTabComponentByContextId(contextId) {
        let idx = this.getTabIndexByContextId(contextId);
        if (idx === -1) {
            return null;
        }
        let tabs = this.tabbedPane.getTabs();
        let tab = tabs[idx];
        if (tab == null) {
            return null;
        }
        return this.tabbedPane.removeComponentOf(tab.getID());
    }

    clearDisabledContext(contextId) {
        let selectedModel = this.tabbedPane.getSelectedModel();
        if (!selectedModel) {
            return;
        }
        selectedModel.removeDisabledIndex(contextId);
    }

    resolveProjectData(projectData) {
        if (projectData && typeof projectData === 'object') {
            return projectData;
        }
        return {};
    }

    resolveLabel(title) {
        if (typeof title === 'string' && title.length > 0) {
            return title;
        }
        let tabIndex = this.tabbedPane.getTabs().length + 1;
        return "Tab " + tabIndex;
    }

    resolveTooltip(tooltip, fallbackLabel) {
        if (typeof tooltip === 'string' && tooltip.length > 0) {
            return tooltip;
        }
        return fallbackLabel;
    }

    resolveIcon(icon) {
        return this.resolveNullable(icon);
    }

    resolveNullable(value) {
        if (typeof value === "undefined") {
            return null;
        }
        return value;
    }
}
