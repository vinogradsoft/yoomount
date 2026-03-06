import Container from "./Container";
import TabbedPaneUI from "./ui/TabbedPaneUI";
import PropertyEvent from "./event/PropertyEvent";
import Tab from "./Tab";
import TabbedPaneLegacyRuntime from "./TabbedPaneLegacyRuntime";
import SlotSchema from "./SlotSchema";

export default class TabbedPane extends Container {

    constructor({installLegacyRuntime = false} = {}) {
        super();
        this.selectedModel;
        this.selectorOfTabSpace = null;
        this.selectorOfEditorSpace = null;
        this.selectorOfTabListSpace = null;
        this.editorManager = null;
        this.dataManager = null;
        this.handler = new Handler(this);
        this.sender;
        this.legacyRuntime = null;
        this.init();
        if (installLegacyRuntime === true) {
            this.installLegacyRuntime();
        }
    }

    init() {
        this.stateSubscribe = false;
        this.stateAccept = false;
        this.setUI(TabbedPaneUI.createUi(this));
    }

    installLegacyRuntime() {
        if (this.legacyRuntime != null) {
            return this.legacyRuntime;
        }
        let runtime = new TabbedPaneLegacyRuntime(this);
        runtime.attachTo(this);
        this.legacyRuntime = runtime;
        return runtime;
    }

    isLegacyRuntimeInstalled() {
        return this.legacyRuntime != null;
    }

    getLegacyRuntime() {
        return this.legacyRuntime;
    }

    createSlotSchema() {
        return new SlotSchema({defaultSlotName: 'editor'})
            .register('tab', (component) => component.getSelectorOfTabSpace())
            .register('editor', (component) => component.getSelectorOfEditorSpace(), ['default'])
            .register('tabList', (component) => component.getSelectorOfTabListSpace());
    }

    setSlotSelector(slotName, selector) {
        let normalizedName = this.slotSchema.assertSupported(slotName, 'TabbedPane');
        if (typeof selector !== 'string' || selector.length < 1) {
            throw new Error('TabbedPane slot "' + normalizedName + '" selector must be a non-empty string');
        }

        if (normalizedName === 'tab') {
            this.setSelectorOfTabSpace(selector);
        } else if (normalizedName === 'editor') {
            this.setSelectorOfEditorSpace(selector);
        } else if (normalizedName === 'tabList') {
            this.setSelectorOfTabListSpace(selector);
        }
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
        this.setSelectorOfTabSpace(selector);
    }

    setSelectorOfTabSpace(selector) {
        let oldValue = this.selectorOfTabSpace;
        this.selectorOfTabSpace = selector;
        this.syncSlotOverride('tab', selector);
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
        this.syncSlotOverride('editor', selector);
        let event = new PropertyEvent(this, 'SELECTOR_OF_EDITOR_SPACE_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setSelectorOfTabListSpace(selector) {
        let oldValue = this.selectorOfTabListSpace;
        this.selectorOfTabListSpace = selector;
        this.syncSlotOverride('tabList', selector);
        let event = new PropertyEvent(this, 'SELECTOR_OF_TAB_LIST_SPACE_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    buildFromEnvironment(environment) {
        let object = environment.getEnvironment();
        if (object != null && object.legacyRuntime === true) {
            this.installLegacyRuntime();
        }
        super.buildFromEnvironment(environment);
    }

    toConfig({legacy = false} = {}) {
        let env = super.toConfig({legacy: legacy});
        if (this.isLegacyRuntimeInstalled()) {
            env.legacyRuntime = true;
        }

        let childConfigs = env.children || env.childs || [];
        let max = childConfigs.length;
        for (let i = 0; i < max; i++) {
            let componentEnv = childConfigs[i];
            let component = this.components[i];
            let insertSpaceName = component.getInsertSpaceName();
            componentEnv.space = this.slotSchema.serialize(insertSpaceName, componentEnv.space, this) || 'default';
        }
        return env;
    }

    getTabs() {
        return this.components.filter(comp => comp instanceof Tab);
    }

    removeEditor(type) {
        if (this.components.length === 0) {
            return null;
        }
        let idx = this.components.findIndex(function (editor) {
            if (!(editor instanceof Tab) && typeof editor.getType === 'function') {
                return editor.getType() === type;
            }
            return false;
        });
        if (idx === -1) {
            return null;
        }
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

    moveTabComponentBefore(sourceContextId, targetContextId) {
        let tabs = this.getTabs();
        let sourceTab = tabs.find((tab) => tab.getID() === sourceContextId);
        let targetTab = tabs.find((tab) => tab.getID() === targetContextId);
        if (sourceTab == null || targetTab == null || sourceTab === targetTab) {
            return false;
        }

        let orderedTabs = tabs.slice().filter((tab) => tab !== sourceTab);
        let targetIndex = orderedTabs.findIndex((tab) => tab === targetTab);
        if (targetIndex === -1) {
            return false;
        }
        orderedTabs.splice(targetIndex, 0, sourceTab);

        let nonTabs = this.components.filter((component) => !(component instanceof Tab));
        this.components = orderedTabs.concat(nonTabs);
        this.moveTabHtmlBefore(sourceTab.getID(), targetTab.getID());
        return true;
    }

    moveTabHtmlBefore(sourceContextId, targetContextId) {
        if (typeof document === 'undefined') {
            return false;
        }
        let sourceElement = document.getElementById(sourceContextId);
        let targetElement = document.getElementById(targetContextId);
        if (sourceElement == null || targetElement == null) {
            return false;
        }
        let parent = targetElement.parentElement;
        if (parent == null) {
            return false;
        }
        parent.insertBefore(sourceElement, targetElement);
        return true;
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
