import Container from "./Container";
import TabbedPaneUI from "./ui/TabbedPaneUI";
import PropertyEvent from "./event/PropertyEvent";
import Tab from "./Tab";
import WorkspaceRuntime from "./WorkspaceRuntime";
import EditorHostRuntime from "./EditorHostRuntime";
import TabbedPaneWorkspaceAdapter from "./TabbedPaneWorkspaceAdapter";
import TabbedPaneWorkspaceBridge from "./TabbedPaneWorkspaceBridge";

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
        this.editorHostRuntime = new EditorHostRuntime(this);
        this.workspaceAdapter = new TabbedPaneWorkspaceAdapter(this, this.workspaceRuntime, this.editorHostRuntime);
        this.workspaceBridge = new TabbedPaneWorkspaceBridge(this);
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
        return this.workspaceBridge.getAcceptMessageMap();
    }

    openTab(event) {
        return this.workspaceBridge.openTab(event);
    }

    openContext(event) {
        return this.workspaceBridge.openContext(event);
    }

    selectContext(event) {
        return this.workspaceBridge.selectContext(event);
    }

    closeContext(event) {
        return this.workspaceBridge.closeContext(event);
    }

    closeActiveContext() {
        return this.workspaceBridge.closeActiveContext();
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
        return this.openWorkspaceContext({
            projectData: projectData,
            title: title,
            icon: icon,
            tooltip: tooltip
        });
    }

    openWorkspaceContext(input = {}) {
        return this.workspaceAdapter.openTab(input);
    }

    registerEditorView(view) {
        return this.workspaceAdapter.registerEditorView(view);
    }

    unregisterEditorView(viewId) {
        return this.workspaceAdapter.unregisterEditorView(viewId);
    }

    setActiveWorkspaceView(contextId, viewId) {
        return this.workspaceAdapter.setActiveWorkspaceView(contextId, viewId);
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
        this.editorHostRuntime.setManager(manager);
        let event = new PropertyEvent(this, 'EDITOR_MANAGER_CHANGED', oldValue, manager);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getEditorManager() {
        return this.editorManager;
    }

    setDataManager(manager) {
        let oldValue = this.dataManager;
        this.dataManager = manager;
        let event = new PropertyEvent(this, 'DATA_MANAGER_CHANGED', oldValue, manager);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getDataManager() {
        return this.dataManager;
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
        return this.closeWorkspaceContext(id);
    }

    removeActiveTab() {
        return this.closeActiveWorkspaceContext();
    }

    closeWorkspaceContext(contextId) {
        return this.workspaceAdapter.closeTabByContextId(contextId);
    }

    closeActiveWorkspaceContext() {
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
        return this.selectWorkspaceContext(contextId);
    }

    selectWorkspaceContext(contextId) {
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

    getEditorHostRuntime() {
        return this.editorHostRuntime;
    }

    getWorkspaceAdapter() {
        return this.workspaceAdapter;
    }

    getWorkspaceBridge() {
        return this.workspaceBridge;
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
