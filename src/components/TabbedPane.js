import Container from "./Container";
import TabbedPaneUI from "./ui/TabbedPaneUI";
import PropertyEvent from "./event/PropertyEvent";
import Tab from "./Tab";
import WorkspaceRuntime from "./WorkspaceRuntime";
import TabbedPaneWorkspaceAdapter from "./TabbedPaneWorkspaceAdapter";

export default class TabbedPane extends Container {

    constructor() {
        super();
        this.selectedModel;
        this.selectorOfTabSpace = null;
        this.selectorOfEditorSpace = null;
        this.selectorOfTabListSpace = null;
        this.editorManager = null;
        this.dataManager = null;
        this.handler = new Handler(this);
        this.sender;
        this.workspaceRuntime = new WorkspaceRuntime();
        this.workspaceAdapter = new TabbedPaneWorkspaceAdapter(this, this.workspaceRuntime);
        this.init();
    }

    init() {
        this.stateSubscribe = false;
        this.stateAccept = false;
        this.setUI(TabbedPaneUI.createUi(this));
    }

    getSender() {
        return this.sender;
    }

    setSender(sender) {
        this.sender = sender;
    }

    getSubscribeMessageMap() {
        return {REGISTER_COMPLETE: this.dummy};
    }

    dummy(e) {

    }

    getAcceptMessageMap() {
        return {
            OPEN_TAB: this.openTab,
            WORKSPACE_OPEN_CONTEXT: this.openContext,
            'workspace/open-context': this.openContext,
            WORKSPACE_SELECT_CONTEXT: this.selectContext,
            'workspace/select-context': this.selectContext,
            WORKSPACE_CLOSE_CONTEXT: this.closeContext,
            'workspace/close-context': this.closeContext,
            WORKSPACE_CLOSE_ACTIVE_CONTEXT: this.closeActiveContext,
            'workspace/close-active-context': this.closeActiveContext
        };
    }

    openTab(event) {
        return this.openContext(event);
    }

    openContext(event) {
        let data = this.resolveMessageData(event);
        let projectData = data.projectData && typeof data.projectData === 'object'
            ? data.projectData
            : {};
        let title = typeof data.title === 'string' ? data.title : null;
        let icon = Object.prototype.hasOwnProperty.call(data, 'icon') ? data.icon : null;
        let tooltip = typeof data.tooltip === 'string' ? data.tooltip : null;
        return this.addTab(projectData, title, icon, tooltip);
    }

    selectContext(event) {
        let data = this.resolveMessageData(event);
        let contextId = this.resolveContextId(data);
        if (contextId == null) {
            return false;
        }
        return this.setSelectedTabByContextId(contextId);
    }

    closeContext(event) {
        let data = this.resolveMessageData(event);
        let contextId = this.resolveContextId(data);
        if (contextId == null) {
            return null;
        }
        return this.removeTab(contextId);
    }

    closeActiveContext() {
        return this.removeActiveTab();
    }

    resolveMessageData(event) {
        if (!event || typeof event !== 'object') {
            return {};
        }
        if (event.meta && typeof event.meta === 'object') {
            return event.meta;
        }
        if (event.payload && typeof event.payload === 'object') {
            return event.payload;
        }
        return event;
    }

    resolveContextId(data) {
        if (!data || typeof data !== 'object') {
            return null;
        }
        if (typeof data.contextId === 'string' && data.contextId.length > 0) {
            return data.contextId;
        }
        if (typeof data.id === 'string' && data.id.length > 0) {
            return data.id;
        }
        if (typeof data.tabId === 'string' && data.tabId.length > 0) {
            return data.tabId;
        }
        return null;
    }

    getSendMessageMap() {
        return ['tab', 'tabj'];
    }

    getName() {
        return 'TabbedPane';
    }

    getType() {
        return 'system';
    }

    setStateAccept(state) {
        this.stateAccept = state;
    }

    setStateSubscribe(state) {
        this.stateSubscribe = state;
    }

    getStateAccept() {
        return this.stateAccept;
    }

    getStateSubscribe() {
        return this.stateSubscribe;
    }

    addTab(projectData, title = null, icon = null, tooltip = null) {
        return this.workspaceAdapter.openTab({
            projectData: projectData,
            title: title,
            icon: icon,
            tooltip: tooltip
        });
    }

    isAddedEditorOf(type) {
        if (this.components.length === 0) {
            return false;
        }
        let idx = this.components.findIndex(i => i.getType() === type);
        return idx !== -1;
    }

    getEditorOf(type) {
        if (this.components.length === 0) {
            return null;
        }
        let idx = this.components.findIndex(i => i.getType() === type);
        if (idx === -1) {
            return null;
        }
        return this.components[idx];
    }

    setEditorManager(manager) {
        let oldValue = this.editorManager;
        this.editorManager = manager;
        let event = new PropertyEvent(this, 'EDITOR_MANAGER_CHANGED', oldValue, manager);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getEditorManager() {
        return this.editorManager;
    }

    addTo(space, component) {
        if (component === this) {
            throw new Error('Component ' + component + " added himself!");
        }
        let parent = component.getParent();
        if (parent != null) {
            parent.removeComponentOf(component.getID());
        }

        if (space === 'tab') {
            component.setInsertSpaceSelector(this.getSelectorOfTabSpace());
        } else if (space === 'editor') {
            component.setInsertSpaceSelector(this.getSelectorOfEditorSpace());
        } else if (space === 'tabList') {
            component.setInsertSpaceSelector(this.getSelectorOfTabListSpace());
        }

        this.components.push(component);
        let event = new PropertyEvent(this, this.contextSupport.COMPONENT_ADDED, null, component);
        this.contextSupport.getSupport(this).executeEvent(event);
        component.setParent(this);
    }

    getSelectorOfTabListSpace() {
        if (this.selectorOfTabListSpace === null) {
            return this.ui.getDefaultSelectorOfTabListSpace(this);
        }
        return this.selectorOfTabListSpace;
    }

    getSelectorOfTabSpace() {
        if (this.selectorOfTabSpace === null) {
            return this.ui.getDefaultSelectorOfTabSpace(this);
        }
        return this.selectorOfTabSpace;
    }

    setSelectorOfTabsSpace(selector) {
        let oldValue = this.selectorOfTabSpace;
        this.selectorOfTabSpace = selector;
        let event = new PropertyEvent(this, 'SELECTOR_OF_TAB_SPACE_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getSelectorOfEditorSpace() {
        if (this.selectorOfEditorSpace === null) {
            return this.ui.getDefaultSelectorOfEditorSpace(this);
        }
        return this.selectorOfEditorSpace;
    }

    setSelectorOfEditorSpace(selector) {
        let oldValue = this.selectorOfEditorSpace;
        this.selectorOfEditorSpace = selector;
        let event = new PropertyEvent(this, 'SELECTOR_OF_EDITOR_SPACE_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getTabs() {
        return this.components.filter(comp => comp instanceof Tab);
    }

    removeTabOf(title) {
        let tabs = this.getTabs();
        if (tabs.length === 0) {
            return null;
        }
        let target = tabs.find(tab => tab.getLabel() === title);
        if (typeof target === "undefined") {
            return null;
        }
        return this.workspaceAdapter.closeTabByContextId(target.getID());
    }

    removeTab(id) {
        return this.workspaceAdapter.closeTabByContextId(id);
    }

    removeActiveTab() {
        return this.workspaceAdapter.closeActiveTab();
    }

    removeEditor(type) {
        if (this.components.length === 0) {
            return null;
        }
        let idx = this.components.findIndex(function (editor) {
            if (editor instanceof Tab) {
                return editor.getType() === type;
            }
            return false;
        });
        return this.removeComponentAt(idx);
    }

    setSelectedModel(selectedModel) {
        let oldValue = this.selectedModel;
        this.selectedModel = selectedModel;
        let event = new PropertyEvent(this, this.contextSupport.SELECTED_MODEL_CHANGED, oldValue, selectedModel);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getSelectedModel() {
        return this.selectedModel;
    }

    getSelectedTabIndex() {
        return this.workspaceAdapter.getSelectedTabIndex();
    }

    getTabIndexOf(contextId) {
        return this.workspaceAdapter.getTabIndexByContextId(contextId);
    }

    getSelectedTabContextId() {
        return this.workspaceAdapter.getSelectedContextId();
    }

    getDisabledTabIndexes() {
        return this.selectedModel.getDisabledIndexes();
    }

    setSelectedTab(index) {
        this.workspaceAdapter.setSelectedTabByIndex(index);
    }

    setSelectedTabByContextId(contextId) {
        return this.workspaceAdapter.selectTabByContextId(contextId);
    }

    addDisabledTabIndexes(ids) {
        this.selectedModel.addDisabledIndexes(ids);
        this.workspaceAdapter.setContextsDisabled(ids, true);
    }

    removeDisabledTabIndexes(ids) {
        this.selectedModel.removeDisabledIndexes(ids);
        this.workspaceAdapter.setContextsDisabled(ids, false);
    }

    isSelectedTab() {
        return this.selectedModel.isSelected();
    }

    isDisabledTab(id) {
        return this.workspaceAdapter.isContextDisabled(id);
    }

    getWorkspaceRuntime() {
        return this.workspaceRuntime;
    }

    getWorkspaceAdapter() {
        return this.workspaceAdapter;
    }

    getTabDescriptors() {
        return this.workspaceAdapter.toTabDescriptors();
    }

}

class Handler {

    constructor(component) {
        this.component = component;
        this.component.addPropertyChangeListener(this);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'SELECTED_MODEL_CHANGED') {
            let oldModel = propertyEvent.getOldValue();
            if (typeof oldModel !== "undefined") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            newModel.addStateChangedListener(this);
        }
        this.component.transform(this.component);
    }

    stateChanged(event) {
        this.component.transform(this.component);
    }

}
