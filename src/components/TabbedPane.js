import Container from "./Container";
import TabbedPaneUI from "./ui/TabbedPaneUI";
import PropertyEvent from "./event/PropertyEvent";
import Tab from "./Tab";
import TabContainer from "./TabContainer";
import SlotSchema from "./SlotSchema";
import {
    TABBED_PANE_CLOSE_TAB,
    TABBED_PANE_MOVE_TAB,
    TABBED_PANE_SELECT_TAB,
    TABBED_PANE_UPDATE_TAB
} from "./TabbedPaneIntentNames";

export default class TabbedPane extends Container {

    constructor() {
        super();
        this.selectedModel = null;
        this.selectorOfTabSpace = null;
        this.selectorOfEditorSpace = null;
        this.selectorOfTabListSpace = null;
        this.editorManager = null;
        this.dataManager = null;
        this.sender = null;
        this.stateSubscribe = false;
        this.stateAccept = false;
        this.tabContainer = null;
        this.init();
    }

    init() {
        this.setUI(TabbedPaneUI.createUi(this));
    }

    createSlotSchema() {
        return new SlotSchema({defaultSlotName: "editor"})
            .register("tabContainer", '[data-ym-role="tabs-container"]')
            .register("editor", (component) => component.getSelectorOfEditorSpace(), ["default"]);
    }

    setSlotSelector(slotName, selector) {
        let normalizedName = this.slotSchema.assertSupported(slotName, "TabbedPane");
        if (typeof selector !== "string" || selector.length < 1) {
            throw new Error("TabbedPane slot \"" + normalizedName + "\" selector must be a non-empty string");
        }

        if (normalizedName === "editor") {
            this.setSelectorOfEditorSpace(selector);
        }
    }

    setTabContainer(tabContainer) {
        let normalized = tabContainer == null ? null : tabContainer;
        if (normalized != null && !(normalized instanceof TabContainer)) {
            throw new Error("TabbedPane tabContainer must be an instance of TabContainer");
        }

        let oldValue = this.tabContainer;
        if (oldValue === normalized) {
            return false;
        }

        if (oldValue != null && oldValue.getParent() === this) {
            this.removeComponent(oldValue);
        }

        this.tabContainer = normalized;

        if (this.tabContainer != null && this.tabContainer.getParent() !== this) {
            this.addTo("tabContainer", this.tabContainer);
        }

        if (this.tabContainer != null) {
            if (this.selectorOfTabSpace != null && typeof this.tabContainer.setSpaceSelector === "function") {
                this.tabContainer.setSpaceSelector(this.selectorOfTabSpace);
            }

            let selectedModel = this.selectedModel;
            if (selectedModel != null && typeof this.tabContainer.setSelectedModel === "function") {
                this.tabContainer.setSelectedModel(selectedModel);
            } else if (selectedModel == null && typeof this.tabContainer.getSelectedModel === "function") {
                this.selectedModel = this.tabContainer.getSelectedModel();
            }
        }

        let event = new PropertyEvent(this, "TAB_CONTAINER_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getTabContainer() {
        return this.tabContainer;
    }

    setDataManager(dataManager) {
        this.dataManager = dataManager;
    }

    getDataManager() {
        return this.dataManager;
    }

    setEditorManager(editorManager) {
        this.editorManager = editorManager;
    }

    getEditorManager() {
        return this.editorManager;
    }

    getSender() {
        return this.sender;
    }

    setSender(sender) {
        this.sender = sender;
    }

    getAcceptMessageMap() {
        return {
            [TABBED_PANE_SELECT_TAB]: this.acceptSelectTab.bind(this),
            [TABBED_PANE_CLOSE_TAB]: this.acceptCloseTab.bind(this),
            [TABBED_PANE_MOVE_TAB]: this.acceptMoveTab.bind(this),
            [TABBED_PANE_UPDATE_TAB]: this.acceptUpdateTab.bind(this)
        };
    }

    getSubscribeMessageMap() {
        return {};
    }

    getSendMessageMap() {
        return [];
    }

    requestSelectTab(payload = {}, options = {}) {
        return this.requestIntent(TABBED_PANE_SELECT_TAB, payload, options);
    }

    requestCloseTab(payload = {}, options = {}) {
        return this.requestIntent(TABBED_PANE_CLOSE_TAB, payload, options);
    }

    requestMoveTab(payload = {}, options = {}) {
        return this.requestIntent(TABBED_PANE_MOVE_TAB, payload, options);
    }

    requestUpdateTab(payload = {}, options = {}) {
        return this.requestIntent(TABBED_PANE_UPDATE_TAB, payload, options);
    }

    requestIntent(intentName, payload = {}, {priority = 1, localFallback = true} = {}) {
        let sender = this.getSender();
        if (sender != null && typeof sender.sendMessage === "function") {
            sender.sendMessage({
                head: "job",
                body: {
                    name: intentName,
                    meta: payload,
                    priority: priority
                }
            });
            return true;
        }

        if (localFallback !== true) {
            return false;
        }

        return this.applyIntent(intentName, payload);
    }

    applyIntent(intentOrMessage, payload = null) {
        let intentName;
        let intentPayload;

        if (typeof intentOrMessage === "string") {
            intentName = intentOrMessage;
            intentPayload = payload != null && typeof payload === "object" ? payload : {};
        } else if (intentOrMessage != null && typeof intentOrMessage === "object") {
            intentName = typeof intentOrMessage.name === "string" ? intentOrMessage.name : null;
            let meta = intentOrMessage.meta != null && typeof intentOrMessage.meta === "object"
                ? intentOrMessage.meta
                : null;
            let messagePayload = intentOrMessage.payload != null && typeof intentOrMessage.payload === "object"
                ? intentOrMessage.payload
                : null;
            intentPayload = meta || messagePayload || {};
        } else {
            return false;
        }

        if (intentName === TABBED_PANE_SELECT_TAB) {
            return this.selectByIntentPayload(intentPayload);
        }
        if (intentName === TABBED_PANE_CLOSE_TAB) {
            return this.closeByIntentPayload(intentPayload);
        }
        if (intentName === TABBED_PANE_MOVE_TAB) {
            return this.moveByIntentPayload(intentPayload);
        }
        if (intentName === TABBED_PANE_UPDATE_TAB) {
            return this.updateByIntentPayload(intentPayload);
        }

        return false;
    }

    acceptSelectTab(event) {
        return this.applyIntent(TABBED_PANE_SELECT_TAB, this.resolveIntentPayload(event));
    }

    acceptCloseTab(event) {
        return this.applyIntent(TABBED_PANE_CLOSE_TAB, this.resolveIntentPayload(event));
    }

    acceptMoveTab(event) {
        return this.applyIntent(TABBED_PANE_MOVE_TAB, this.resolveIntentPayload(event));
    }

    acceptUpdateTab(event) {
        return this.applyIntent(TABBED_PANE_UPDATE_TAB, this.resolveIntentPayload(event));
    }

    resolveIntentPayload(event) {
        if (event == null || typeof event !== "object") {
            return {};
        }
        if (event.meta != null && typeof event.meta === "object") {
            return event.meta;
        }
        if (event.payload != null && typeof event.payload === "object") {
            return event.payload;
        }
        return event;
    }

    resolveTabIndexFromPayload(payload) {
        if (payload != null && Number.isInteger(payload.index)) {
            return payload.index;
        }
        if (payload != null && typeof payload.tabId === "string" && payload.tabId.length > 0) {
            return this.getTabIndexById(payload.tabId);
        }
        return -1;
    }

    selectByIntentPayload(payload) {
        let index = this.resolveTabIndexFromPayload(payload);
        if (index === -1) {
            return false;
        }
        return this.selectTab(index);
    }

    closeByIntentPayload(payload) {
        let index = this.resolveTabIndexFromPayload(payload);
        if (index === -1) {
            return false;
        }
        return this.removeTab(index) != null;
    }

    moveByIntentPayload(payload) {
        if (payload != null
            && typeof payload.sourceTabId === "string"
            && typeof payload.targetTabId === "string") {
            return this.moveTabById(payload.sourceTabId, payload.targetTabId, payload.position);
        }

        let fromIndex = payload != null && Number.isInteger(payload.fromIndex) ? payload.fromIndex : -1;
        let toIndex = payload != null && Number.isInteger(payload.toIndex) ? payload.toIndex : -1;
        if (fromIndex === -1 || toIndex === -1) {
            return false;
        }

        return this.moveTab(fromIndex, toIndex);
    }

    updateByIntentPayload(payload) {
        if (payload == null || typeof payload !== "object") {
            return false;
        }

        let patch = payload.patch != null && typeof payload.patch === "object" ? payload.patch : null;
        if (patch == null) {
            return false;
        }

        let index = this.resolveTabIndexFromPayload(payload);
        if (index === -1) {
            return false;
        }

        return this.updateTab(index, patch);
    }

    getName() {
        return "TabbedPane";
    }

    getType() {
        return "system";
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

    getSelectorOfTabListSpace() {
        if (this.selectorOfTabListSpace == null) {
            return '[data-ym-role="tabs-overflow-trigger"]';
        }
        return this.selectorOfTabListSpace;
    }

    setSelectorOfTabListSpace(selector) {
        let oldValue = this.selectorOfTabListSpace;
        this.selectorOfTabListSpace = selector;
        let event = new PropertyEvent(this, "SELECTOR_OF_TAB_LIST_SPACE_CHANGED", oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getSelectorOfTabSpace() {
        if (this.selectorOfTabSpace == null) {
            return '[data-ym-role="tabs-list"]';
        }
        return this.selectorOfTabSpace;
    }

    setSelectorOfTabsSpace(selector) {
        this.setSelectorOfTabSpace(selector);
    }

    setSelectorOfTabSpace(selector) {
        let oldValue = this.selectorOfTabSpace;
        this.selectorOfTabSpace = selector;
        if (this.tabContainer != null && typeof this.tabContainer.setSpaceSelector === "function") {
            this.tabContainer.setSpaceSelector(selector);
        }
        let event = new PropertyEvent(this, "SELECTOR_OF_TAB_SPACE_CHANGED", oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getSelectorOfEditorSpace() {
        if (this.selectorOfEditorSpace == null) {
            return this.ui.getDefaultSelectorOfEditorSpace(this);
        }
        return this.selectorOfEditorSpace;
    }

    setSelectorOfEditorSpace(selector) {
        let oldValue = this.selectorOfEditorSpace;
        this.selectorOfEditorSpace = selector;
        this.syncSlotOverride("editor", selector);
        let event = new PropertyEvent(this, "SELECTOR_OF_EDITOR_SPACE_CHANGED", oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getTabsModel() {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getModel !== "function") {
            return null;
        }
        return tabContainer.getModel();
    }

    getTabRecords() {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTabRecords !== "function") {
            return [];
        }
        return tabContainer.getTabRecords();
    }

    getTabs() {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTabs !== "function") {
            return [];
        }
        return tabContainer.getTabs();
    }

    countTabs() {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.countTabs !== "function") {
            return 0;
        }
        return tabContainer.countTabs();
    }

    getTab(index) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTab !== "function") {
            return null;
        }
        return tabContainer.getTab(index);
    }

    getTabById(tabId) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTabById !== "function") {
            return null;
        }
        return tabContainer.getTabById(tabId);
    }

    getTabIndexById(tabId) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTabIndexById !== "function") {
            return -1;
        }
        return tabContainer.getTabIndexById(tabId);
    }

    getTabIndexOfTitle(title) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTabIndexOfTitle !== "function") {
            return -1;
        }
        return tabContainer.getTabIndexOfTitle(title);
    }

    getSelectedTabIndex() {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getSelectedTabIndex !== "function") {
            return -1;
        }
        return tabContainer.getSelectedTabIndex();
    }

    getSelectedTabId() {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getSelectedTabId !== "function") {
            return null;
        }
        return tabContainer.getSelectedTabId();
    }

    getSelectedTabContextId() {
        return this.getSelectedTabId();
    }

    resolveTabFromInput(component) {
        if (component instanceof Tab) {
            return component;
        }

        let tab = new Tab();
        let isHostedComponent = component != null
            && typeof component.getParent === "function"
            && typeof component.getID === "function";
        if (isHostedComponent) {
            tab.setHostedComponent(component);
        }

        return tab;
    }

    attachHostedComponent(tab) {
        if (tab == null || typeof tab.getHostedComponent !== "function") {
            return;
        }

        let hosted = tab.getHostedComponent();
        if (hosted == null) {
            return;
        }

        if (hosted.getParent() !== this) {
            this.addTo("editor", hosted);
        }
    }

    addTab(component, options = {}) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.addTab !== "function") {
            return {
                index: -1,
                tabId: null
            };
        }

        let tab = this.resolveTabFromInput(component);
        this.attachHostedComponent(tab);

        let result = tabContainer.addTab(tab, options);
        return {
            index: result.index,
            tabId: result.tabId
        };
    }

    insertTab(index, component, options = {}) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.insertTab !== "function") {
            return {
                index: -1,
                tabId: null
            };
        }

        let tab = this.resolveTabFromInput(component);
        this.attachHostedComponent(tab);

        let result = tabContainer.insertTab(index, tab, options);
        return {
            index: result.index,
            tabId: result.tabId
        };
    }

    removeTab(index) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTab !== "function" || typeof tabContainer.removeTab !== "function") {
            return null;
        }

        let tab = tabContainer.getTab(index);
        if (tab == null) {
            return null;
        }

        let hostedComponent = typeof tab.getHostedComponent === "function" ? tab.getHostedComponent() : null;
        let removedTab = tabContainer.removeTab(index);
        if (hostedComponent != null && hostedComponent.getParent() === this) {
            this.removeComponent(hostedComponent);
        }

        return hostedComponent != null ? hostedComponent : removedTab;
    }

    removeTabById(tabId) {
        let index = this.getTabIndexById(tabId);
        if (index === -1) {
            return null;
        }
        return this.removeTab(index);
    }

    selectTab(index) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.selectTab !== "function") {
            return false;
        }
        return tabContainer.selectTab(index);
    }

    selectTabById(tabId) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.selectTabById !== "function") {
            return false;
        }
        return tabContainer.selectTabById(tabId);
    }

    moveTab(fromIndex, toIndex) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.moveTab !== "function") {
            return false;
        }
        return tabContainer.moveTab(fromIndex, toIndex);
    }

    moveTabById(sourceTabId, targetTabId, position = "before") {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.moveTabById !== "function") {
            return false;
        }
        return tabContainer.moveTabById(sourceTabId, targetTabId, position);
    }

    moveTabComponentBefore(sourceContextId, targetContextId) {
        return this.moveTabById(sourceContextId, targetContextId, "before");
    }

    setTabTitle(index, title) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.setTabTitle !== "function") {
            return false;
        }
        return tabContainer.setTabTitle(index, title);
    }

    getTabTitle(index) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTabTitle !== "function") {
            return null;
        }
        return tabContainer.getTabTitle(index);
    }

    setTabIcon(index, icon) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.setTabIcon !== "function") {
            return false;
        }
        return tabContainer.setTabIcon(index, icon);
    }

    getTabIcon(index) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTabIcon !== "function") {
            return null;
        }
        return tabContainer.getTabIcon(index);
    }

    setTabClosable(index, closable) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.setTabClosable !== "function") {
            return false;
        }
        return tabContainer.setTabClosable(index, closable);
    }

    isTabClosable(index) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.isTabClosable !== "function") {
            return false;
        }
        return tabContainer.isTabClosable(index);
    }

    updateTab(index, patch) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.updateTab !== "function") {
            return false;
        }
        return tabContainer.updateTab(index, patch);
    }

    getTabDescriptors() {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTabDescriptors !== "function") {
            return [];
        }
        return tabContainer.getTabDescriptors();
    }

    setSelectedModel(selectedModel) {
        let normalized = typeof selectedModel === "undefined" ? null : selectedModel;
        let oldValue = this.getSelectedModel();

        if (this.tabContainer != null && typeof this.tabContainer.setSelectedModel === "function") {
            this.tabContainer.setSelectedModel(normalized);
        }

        this.selectedModel = normalized;

        let newValue = this.getSelectedModel();
        if (oldValue === newValue) {
            return false;
        }

        let event = new PropertyEvent(this, this.contextSupport.SELECTED_MODEL_CHANGED, oldValue, newValue);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getSelectedModel() {
        if (this.tabContainer != null && typeof this.tabContainer.getSelectedModel === "function") {
            let selectedModel = this.tabContainer.getSelectedModel();
            if (selectedModel != null) {
                return selectedModel;
            }
        }
        return this.selectedModel;
    }

    removeEditor(type) {
        if (this.components.length === 0) {
            return null;
        }

        let idx = this.components.findIndex((editor) => {
            if (editor instanceof Tab) {
                return false;
            }
            if (editor === this.tabContainer) {
                return false;
            }
            return typeof editor.getType === "function" && editor.getType() === type;
        });

        if (idx === -1) {
            return null;
        }

        return this.removeComponentAt(idx);
    }

    isAddedEditorOf(type) {
        return this.getEditorOf(type) != null;
    }

    getEditorOf(type) {
        if (this.components.length === 0) {
            return null;
        }

        let idx = this.components.findIndex((editor) => {
            if (editor instanceof Tab || editor === this.tabContainer) {
                return false;
            }
            return typeof editor.getType === "function" && editor.getType() === type;
        });

        if (idx === -1) {
            return null;
        }

        return this.components[idx];
    }

}
