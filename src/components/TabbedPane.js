import Container from "./Container";
import TabbedPaneUI from "./ui/TabbedPaneUI";
import PropertyEvent from "./event/PropertyEvent";
import EditorPlugin from "./EditorPlugin";
import Tab from "./Tab";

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
        return [];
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
        let tab = new Tab();
        tab.setIcon(icon);
        tab.setLabel(title);
        tab.setTooltipText(tooltip);

        let idxTab = this.getComponentCount();
        this.addTo('tab', tab);

        let projectId = tab.getID();
        projectData.projectId = projectId;

        this.selectedModel.setSelectedIndex(idxTab);

        // this.dataManager.createManager(projectId);
        // this.editorManager.switchEditor(projectData.editorType);
        // this.dataManager.switchManager(projectId);
    }

    isAddedEditorOf(type) {
        if (this.components.length === 0) {
            return false;
        }
        var idx = this.components.findIndex(i => i.getType() === type);
        if (idx === -1) {
            return false;
        }
        return true;
    }

    getEditorOf(type) {
        if (this.components.length === 0) {
            return null;
        }
        var idx = this.components.findIndex(i => i.getType() === type);
        if (idx === -1) {
            return null;
        }
        return this.components[idx];
    }

    setEditorManager(manager) {
        let oldValue = this.editorManager;
        this.editorManager = manager;
        var evt = new PropertyEvent(this, 'EDITOR_MANAGER_CHANGED', oldValue, manager);
        this.contextSupport.getSupport(this).executEvent(evt);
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
            component.setIndicateInsert(this.getSelectorOfTabSpace());
        } else if (space === 'editor') {
            component.setIndicateInsert(this.getSelectorOfEditorSpace());
        } else if (space === 'tabList') {
            component.setIndicateInsert(this.getSelectorOfTabListSpace());
        }

        this.components.push(component);
        var evt = new PropertyEvent(this, this.contextSupport.COMPONENT_ADDED, null, component);
        this.contextSupport.getSupport(this).executEvent(evt);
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
        var evt = new PropertyEvent(this, 'SELECTOR_OF_TAB_SPACE_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executEvent(evt);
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
        var evt = new PropertyEvent(this, 'SELECTOR_OF_EDITOR_SPACE_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getTabs() {
        let tabs = this.components.filter(comp => comp.constructor.name === 'Tab');
        return tabs;
    }

    removeTabOf(title) {
        if (this.components.length === 0) {
            return null;
        }
        var idx = this.components.findIndex(function (tab) {
            if (tab.constructor.name === 'Tab') {
                return tab.getLabel() === title;
            }
            return false;
        });
        return this.removeComponentAt(idx);
    }

    removeTab(id) {
        if (this.components.length === 0) {
            return null;
        }
        var idx = this.components.findIndex(function (tab) {
            if (tab.constructor.name === 'Tab') {
                return tab.getID() === id;
            }
            return false;
        });
        return this.removeComponentAt(idx);
    }

    removeEditor(type) {
        if (this.components.length === 0) {
            return null;
        }
        var idx = this.components.findIndex(function (editor) {
            if (editor.constructor.name === 'Tab') {
                return editor.getType() === type;
            }
            return false;
        });
        return this.removeComponentAt(idx);
    }

    setSelectedModel(selectedModel) {
        let oldValue = this.selectedModel;
        this.selectedModel = selectedModel;
        var evt = new PropertyEvent(this, this.contextSupport.SELECTED_MODEL_CHANGED, oldValue, selectedModel);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getSelectedModel() {
        return this.selectedModel;
    }

    getSelectedTabIndex() {
        return this.selectedModel.getSelectedIndex();
    }

    getDisabledTabIndexes() {
        return this.selectedModel.getDisabledIndexes();
    }

    setSelectedTab(index) {
        this.selectedModel.setSelectedIndex(index);
    }

    addDisabledTabIndexes(ids) {
        this.selectedModel.addDisabledIndexes(ids);
    }

    removeDisabledTabIndexes(ids) {
        this.selectedModel.removeDisabledIndexes(ids);
    }

    isSelectedTab() {
        return this.selectedModel.isSelected();
    }

    isDisabledTab(id) {
        return this.selectedModel.isDisabled(id);
    }

}

class Handler {

    constructor(comp) {
        this.comp = comp;
        this.comp.addPropertyChengeListener(this);
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name === 'SELECTED_MODEL_CHANGED') {
            let oldModel = proppertyEvent.getOldValue();
            if (typeof oldModel !== "undefined") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = proppertyEvent.getNewValue();
            newModel.addStateChangedListener(this);
        }
        this.comp.transform(this.comp);
    }

    stateChanged(e) {
        this.comp.transform(this.comp);
    }

}