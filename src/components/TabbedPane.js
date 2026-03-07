import Container from "./Container";
import TabbedPaneUI from "./ui/TabbedPaneUI";
import PropertyEvent from "./event/PropertyEvent";
import Tab from "./Tab";
import TabContainer from "./TabContainer";
import TabbedPaneLegacyRuntime from "./TabbedPaneLegacyRuntime";
import SlotSchema from "./SlotSchema";
import {
    TABBED_PANE_CLOSE_TAB,
    TABBED_PANE_MOVE_TAB,
    TABBED_PANE_SELECT_TAB,
    TABBED_PANE_UPDATE_TAB
} from "./TabbedPaneIntentNames";
import {WORKSPACE_INTENTS} from "./WorkspaceIntentNames";

export default class TabbedPane extends Container {

    constructor({installLegacyRuntime = false} = {}) {
        super();
        this.selectedModel = null;
        this.selectorOfTabSpace = null;
        this.selectorOfEditorSpace = null;
        this.selectorOfTabListSpace = null;
        this.editorManager = null;
        this.dataManager = null;
        this.handler = new Handler(this);
        this.sender;
        this.legacyRuntime = null;
        this.tabContainer = null;
        this.init();
        if (installLegacyRuntime === true) {
            this.installLegacyRuntime();
        }
    }

    init() {
        this.stateSubscribe = false;
        this.stateAccept = false;
        this.setUI(TabbedPaneUI.createUi(this));
        this.syncTabsModelFromComponents();
    }

    installLegacyRuntime() {
        if (this.legacyRuntime != null) {
            return this.legacyRuntime;
        }
        let runtime = new TabbedPaneLegacyRuntime(this);
        runtime.attachTo(this);
        this.legacyRuntime = runtime;
        this.installLegacyManagers();
        return runtime;
    }

    isLegacyRuntimeInstalled() {
        return this.legacyRuntime != null;
    }

    getLegacyRuntime() {
        return this.legacyRuntime;
    }

    installLegacyManagers() {
        if (this.ui == null || typeof this.ui.installManagers !== 'function') {
            return false;
        }

        let hasDataManagerApi = typeof this.getDataManager === 'function';
        let hasEditorManagerApi = typeof this.getEditorManager === 'function';
        let needsDataManager = hasDataManagerApi && this.getDataManager() == null;
        let needsEditorManager = hasEditorManagerApi && this.getEditorManager() == null;
        if (!needsDataManager && !needsEditorManager) {
            return false;
        }

        this.ui.installManagers(this);
        return true;
    }

    setTabContainer(tabContainer) {
        let normalized = tabContainer == null ? null : tabContainer;
        if (normalized != null && !(normalized instanceof TabContainer)) {
            throw new Error('TabbedPane tabContainer must be an instance of TabContainer');
        }

        let currentSelectedModel = this.getSelectedModel();
        let oldValue = this.tabContainer;
        if (oldValue === normalized) {
            return false;
        }

        if (oldValue != null && oldValue.getParent() === this) {
            this.removeComponent(oldValue);
        }

        this.tabContainer = normalized;

        if (this.tabContainer != null && this.tabContainer.getParent() !== this) {
            this.addTo('tabContainer', this.tabContainer);
        }

        if (this.tabContainer != null) {
            let selectedModel = this.selectedModel != null ? this.selectedModel : currentSelectedModel;
            if (selectedModel != null && typeof this.tabContainer.setSelectedModel === 'function') {
                this.tabContainer.setSelectedModel(selectedModel);
            }
            if (selectedModel == null && typeof this.tabContainer.getSelectedModel === 'function') {
                selectedModel = this.tabContainer.getSelectedModel();
                if (selectedModel != null) {
                    this.setSelectedModel(selectedModel);
                }
            }
        } else if (this.selectedModel == null && currentSelectedModel != null) {
            this.selectedModel = currentSelectedModel;
        }

        let event = new PropertyEvent(this, 'TAB_CONTAINER_CHANGED', oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        this.syncTabsModelFromComponents();
        return true;
    }

    getTabContainer() {
        return this.tabContainer;
    }

    getTabsModel() {
        let container = this.getTabContainer();
        if (container == null || typeof container.getModel !== 'function') {
            return null;
        }
        return container.getModel();
    }

    getTabRecords() {
        let model = this.getTabsModel();
        if (model == null || typeof model.getCount !== 'function' || typeof model.getItemAt !== 'function') {
            return [];
        }
        let records = [];
        let max = model.getCount();
        for (let i = 0; i < max; i++) {
            let item = model.getItemAt(i);
            if (item != null && item.tab instanceof Tab) {
                records.push(item);
            }
        }
        return records;
    }

    buildTabRecord(tab) {
        return {
            id: tab.getID(),
            label: tab.getLabel(),
            icon: tab.getIcon(),
            closable: typeof tab.isClosable === 'function' ? tab.isClosable() : true,
            tab
        };
    }

    syncTabsModelFromComponents() {
        let model = this.getTabsModel();
        if (model == null) {
            return false;
        }

        let tabs = this.components.filter((component) => component instanceof Tab);
        let nextRecords = tabs.map((tab) => this.buildTabRecord(tab));

        if (Array.isArray(model.items)) {
            model.items = nextRecords;
            return true;
        }

        return false;
    }

    createSlotSchema() {
        return new SlotSchema({defaultSlotName: 'editor'})
            .register('tabContainer', '.cmln-tab-container')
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

    getAcceptMessageMap() {
        let map = {
            [TABBED_PANE_SELECT_TAB]: this.acceptSelectTab.bind(this),
            [TABBED_PANE_CLOSE_TAB]: this.acceptCloseTab.bind(this),
            [TABBED_PANE_MOVE_TAB]: this.acceptMoveTab.bind(this),
            [TABBED_PANE_UPDATE_TAB]: this.acceptUpdateTab.bind(this)
        };

        if (typeof this.openContext === 'function') {
            map[WORKSPACE_INTENTS.OPEN_CONTEXT] = this.openContext.bind(this);
        }
        if (typeof this.selectContext === 'function') {
            map[WORKSPACE_INTENTS.SELECT_CONTEXT] = this.selectContext.bind(this);
        }
        if (typeof this.closeContext === 'function') {
            map[WORKSPACE_INTENTS.CLOSE_CONTEXT] = this.closeContext.bind(this);
        }
        if (typeof this.closeActiveContext === 'function') {
            map[WORKSPACE_INTENTS.CLOSE_ACTIVE_CONTEXT] = this.closeActiveContext.bind(this);
        }
        if (typeof this.registerEditorView === 'function') {
            map[WORKSPACE_INTENTS.REGISTER_EDITOR_VIEW] = this.registerEditorView.bind(this);
        }
        if (typeof this.unregisterEditorView === 'function') {
            map[WORKSPACE_INTENTS.UNREGISTER_EDITOR_VIEW] = this.unregisterEditorView.bind(this);
        }
        if (typeof this.setActiveView === 'function') {
            map[WORKSPACE_INTENTS.SET_ACTIVE_VIEW] = this.setActiveView.bind(this);
        }

        let legacyRuntime = this.getLegacyRuntime();
        if (legacyRuntime != null && typeof legacyRuntime.getAcceptMessageMap === 'function') {
            let legacyMap = legacyRuntime.getAcceptMessageMap();
            if (legacyMap != null && typeof legacyMap === 'object') {
                return Object.assign({}, map, legacyMap);
            }
        }

        return map;
    }

    getSubscribeMessageMap() {
        return {REGISTER_COMPLETE: this.dummy};
    }

    dummy(e) {

    }

    getSendMessageMap() {
        return ['tab', 'tabj'];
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
        if (sender != null && typeof sender.sendMessage === 'function') {
            sender.sendMessage({
                head: 'job',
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

        if (typeof intentOrMessage === 'string') {
            intentName = intentOrMessage;
            intentPayload = payload != null && typeof payload === 'object' ? payload : {};
        } else if (intentOrMessage != null && typeof intentOrMessage === 'object') {
            intentName = typeof intentOrMessage.name === 'string'
                ? intentOrMessage.name
                : null;
            let meta = intentOrMessage.meta != null && typeof intentOrMessage.meta === 'object'
                ? intentOrMessage.meta
                : null;
            let messagePayload = intentOrMessage.payload != null && typeof intentOrMessage.payload === 'object'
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
        if (event == null || typeof event !== 'object') {
            return {};
        }
        if (event.meta != null && typeof event.meta === 'object') {
            return event.meta;
        }
        if (event.payload != null && typeof event.payload === 'object') {
            return event.payload;
        }
        return event;
    }

    resolveTabIndexFromPayload(payload) {
        if (payload != null && Number.isInteger(payload.index)) {
            return payload.index;
        }
        if (payload != null && typeof payload.tabId === 'string' && payload.tabId.length > 0) {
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
            && typeof payload.sourceTabId === 'string'
            && typeof payload.targetTabId === 'string') {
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
        if (payload == null || typeof payload !== 'object') {
            return false;
        }
        let patch = payload.patch != null && typeof payload.patch === 'object' ? payload.patch : null;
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
        let tabs = this.getTabRecords().map((record) => record.tab);
        if (tabs.length !== 0) {
            return tabs;
        }

        let fallbackTabs = this.components.filter((component) => component instanceof Tab);
        if (fallbackTabs.length > 0) {
            this.syncTabsModelFromComponents();
            return this.getTabRecords().map((record) => record.tab);
        }
        return [];
    }

    countTabs() {
        let model = this.getTabsModel();
        if (model != null && typeof model.getCount === 'function') {
            return model.getCount();
        }
        return this.getTabs().length;
    }

    getTab(index) {
        let tabs = this.getTabs();
        if (!Number.isInteger(index) || index < 0 || index >= tabs.length) {
            return null;
        }
        return tabs[index];
    }

    getTabById(tabId) {
        if (typeof tabId !== 'string' || tabId.length < 1) {
            return null;
        }
        let index = this.getTabIndexById(tabId);
        if (index < 0) {
            return null;
        }
        return this.getTab(index);
    }

    getTabIndexOfTitle(title) {
        if (typeof title !== 'string') {
            return -1;
        }
        let tabs = this.getTabs();
        return tabs.findIndex((tab) => tab.getLabel() === title);
    }

    getSelectedTabIndex() {
        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.getSelectedIndex !== 'function') {
            return -1;
        }
        let index = selectedModel.getSelectedIndex();
        if (!Number.isInteger(index) || index < 0 || index >= this.countTabs()) {
            return -1;
        }
        return index;
    }

    getSelectedTabId() {
        let selectedTab = this.getTab(this.getSelectedTabIndex());
        return selectedTab != null ? selectedTab.getID() : null;
    }

    getSelectedTabContextId() {
        return this.getSelectedTabId();
    }

    addTab(component, options = {}) {
        let tab = component instanceof Tab ? component : new Tab();
        let isHostedComponent = component != null
            && component instanceof Tab === false
            && typeof component.getParent === 'function'
            && typeof component.getID === 'function';
        if (isHostedComponent) {
            tab.setHostedComponent(component);
            this.addTo('editor', component);
        }
        this.applyTabOptions(tab, options, this.countTabs() + 1);
        this.addTo('tab', tab);

        let index = this.getTabIndexById(tab.getID());
        if (options.select !== false) {
            this.selectTab(index);
        } else {
            this.syncSelectionAfterMutation();
        }

        return {
            index: index,
            tabId: tab.getID()
        };
    }

    insertTab(index, component, options = {}) {
        let targetIndex = this.normalizeTabIndex(index, true);
        if (targetIndex === -1) {
            return {
                index: -1,
                tabId: null
            };
        }
        let insertOptions = Object.assign({}, options);
        if (!Object.prototype.hasOwnProperty.call(insertOptions, 'select')) {
            insertOptions.select = false;
        }

        let result = this.addTab(component, insertOptions);
        if (result.index === -1) {
            return result;
        }

        if (result.index !== targetIndex) {
            this.moveTab(result.index, targetIndex);
            result.index = targetIndex;
        }

        if (insertOptions.select === true) {
            this.selectTab(targetIndex);
        }

        return result;
    }

    removeTab(index) {
        let tab = this.getTab(index);
        if (tab == null) {
            return null;
        }

        let previousSelectedId = this.getSelectedTabId();
        let hostedComponent = typeof tab.getHostedComponent === 'function' ? tab.getHostedComponent() : null;
        this.removeComponentOf(tab.getID());
        if (hostedComponent != null && hostedComponent.getParent() === this) {
            this.removeComponentOf(hostedComponent.getID());
        }

        this.syncSelectionAfterRemoval(index, tab.getID(), previousSelectedId);
        if (hostedComponent != null) {
            return hostedComponent;
        }
        return tab;
    }

    removeTabById(tabId) {
        let index = this.getTabIndexById(tabId);
        if (index === -1) {
            return null;
        }
        return this.removeTab(index);
    }

    selectTab(index) {
        let normalizedIndex = this.normalizeTabIndex(index, false);
        if (normalizedIndex !== index) {
            return false;
        }

        let tab = this.getTab(normalizedIndex);
        if (tab == null) {
            return false;
        }

        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.setSelectedIndex !== 'function') {
            return false;
        }

        if (typeof selectedModel.isDisabled === 'function' && selectedModel.isDisabled(tab.getID())) {
            return false;
        }

        selectedModel.setSelectedIndex(normalizedIndex);
        return true;
    }

    selectTabById(tabId) {
        let index = this.getTabIndexById(tabId);
        if (index === -1) {
            return false;
        }
        return this.selectTab(index);
    }

    moveTab(fromIndex, toIndex) {
        let normalizedFrom = this.normalizeTabIndex(fromIndex, false);
        let normalizedTo = this.normalizeTabIndex(toIndex, false);
        if (normalizedFrom !== fromIndex || normalizedTo !== toIndex) {
            return false;
        }
        if (normalizedFrom === normalizedTo) {
            return true;
        }

        let model = this.getTabsModel();
        if (model == null || typeof model.remove !== 'function' || typeof model.insert !== 'function') {
            return false;
        }

        let selectedTabId = this.getSelectedTabId();
        let moved = model.remove(normalizedFrom);
        model.insert(normalizedTo, moved);

        let orderedTabs = this.getTabs();
        let nonTabs = this.components.filter((component) => !(component instanceof Tab));
        this.components = orderedTabs.concat(nonTabs);
        this.reorderTabsInView(orderedTabs);
        this.restoreSelectionByTabId(selectedTabId);
        return true;
    }

    moveTabById(sourceTabId, targetTabId, position = 'before') {
        let sourceIndex = this.getTabIndexById(sourceTabId);
        let targetIndex = this.getTabIndexById(targetTabId);
        if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) {
            return false;
        }

        let normalizedPosition = position === 'after' ? 'after' : 'before';
        let destinationIndex = normalizedPosition === 'after' ? targetIndex + 1 : targetIndex;
        if (sourceIndex < destinationIndex) {
            destinationIndex -= 1;
        }
        return this.moveTab(sourceIndex, destinationIndex);
    }

    setTabTitle(index, title) {
        if (typeof title !== 'string') {
            return false;
        }
        let tab = this.getTab(index);
        if (tab == null) {
            return false;
        }
        tab.setLabel(title);
        return true;
    }

    getTabTitle(index) {
        let tab = this.getTab(index);
        if (tab == null) {
            return null;
        }
        return tab.getLabel();
    }

    setTabIcon(index, icon) {
        let tab = this.getTab(index);
        if (tab == null) {
            return false;
        }
        tab.setIcon(icon);
        return true;
    }

    getTabIcon(index) {
        let tab = this.getTab(index);
        if (tab == null) {
            return null;
        }
        return tab.getIcon();
    }

    setTabClosable(index, closable) {
        let tab = this.getTab(index);
        if (tab == null || typeof tab.setClosable !== 'function') {
            return false;
        }
        tab.setClosable(closable !== false);
        return true;
    }

    isTabClosable(index) {
        let tab = this.getTab(index);
        if (tab == null || typeof tab.isClosable !== 'function') {
            return false;
        }
        return tab.isClosable();
    }

    updateTab(index, patch) {
        let tab = this.getTab(index);
        if (tab == null || patch == null || typeof patch !== 'object') {
            return false;
        }

        if (Object.prototype.hasOwnProperty.call(patch, 'title')) {
            if (!this.setTabTitle(index, patch.title)) {
                return false;
            }
        }
        if (Object.prototype.hasOwnProperty.call(patch, 'icon')) {
            this.setTabIcon(index, patch.icon);
        }
        if (Object.prototype.hasOwnProperty.call(patch, 'closable')) {
            this.setTabClosable(index, patch.closable);
        }
        if (Object.prototype.hasOwnProperty.call(patch, 'enabled')) {
            tab.setEnable(patch.enabled !== false);
        }
        return true;
    }

    getTabDescriptors() {
        let selectedTabId = this.getSelectedTabId();
        let selectedModel = this.getSelectedModel();
        let tabs = this.getTabs();
        return tabs.map((tab) => {
            let contextId = tab.getID();
            let disabled = selectedModel != null && typeof selectedModel.isDisabled === 'function'
                ? selectedModel.isDisabled(contextId)
                : false;
            return {
                contextId: contextId,
                label: tab.getLabel(),
                icon: tab.getIcon(),
                active: contextId === selectedTabId,
                disabled: disabled,
                closable: typeof tab.isClosable === 'function' ? tab.isClosable() : true
            };
        });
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
        let normalized = typeof selectedModel === 'undefined' ? null : selectedModel;
        let oldValue = this.getSelectedModel();
        if (oldValue === normalized) {
            return false;
        }
        if (this.tabContainer != null && typeof this.tabContainer.setSelectedModel === 'function') {
            this.tabContainer.setSelectedModel(normalized);
        }
        this.selectedModel = normalized;
        let newValue = this.getSelectedModel();
        if (newValue === oldValue) {
            return false;
        }
        let event = new PropertyEvent(this, this.contextSupport.SELECTED_MODEL_CHANGED, oldValue, newValue);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getSelectedModel() {
        if (this.tabContainer != null && typeof this.tabContainer.getSelectedModel === 'function') {
            let selectedModel = this.tabContainer.getSelectedModel();
            if (selectedModel != null) {
                return selectedModel;
            }
        }
        return this.selectedModel;
    }

    moveTabComponentBefore(sourceContextId, targetContextId) {
        return this.moveTabById(sourceContextId, targetContextId, 'before');
    }

    applyTabOptions(tab, options = {}, fallbackNumber) {
        let fallbackTitle = 'Tab ' + fallbackNumber;
        let hasTitle = Object.prototype.hasOwnProperty.call(options, 'title');
        let title = hasTitle ? options.title : tab.getLabel();
        if (typeof title !== 'string' || title.length < 1) {
            title = fallbackTitle;
        }
        tab.setLabel(title);

        if (Object.prototype.hasOwnProperty.call(options, 'icon')) {
            tab.setIcon(options.icon);
        } else if (typeof tab.getIcon() === 'undefined') {
            tab.setIcon(null);
        }

        if (Object.prototype.hasOwnProperty.call(options, 'closable') && typeof tab.setClosable === 'function') {
            tab.setClosable(options.closable !== false);
        }

        if (Object.prototype.hasOwnProperty.call(options, 'enabled')) {
            tab.setEnable(options.enabled !== false);
        }

        if (Object.prototype.hasOwnProperty.call(options, 'tooltip') && typeof tab.setTooltipText === 'function') {
            tab.setTooltipText(options.tooltip);
        } else if (typeof tab.getTooltipText === 'function' && typeof tab.getTooltipText() === 'undefined') {
            tab.setTooltipText(title);
        }
    }

    getTabIndexById(tabId) {
        if (typeof tabId !== 'string' || tabId.length < 1) {
            return -1;
        }
        let model = this.getTabsModel();
        if (model != null && typeof model.getIndexOf === 'function') {
            return model.getIndexOf(tabId);
        }
        let tabs = this.getTabs();
        return tabs.findIndex((tab) => tab.getID() === tabId);
    }

    normalizeTabIndex(index, allowEnd = false) {
        if (!Number.isInteger(index)) {
            return -1;
        }
        let count = this.countTabs();
        let maxIndex = allowEnd ? count : count - 1;
        if (index < 0) {
            return allowEnd ? 0 : -1;
        }
        if (index > maxIndex) {
            return allowEnd ? count : -1;
        }
        return index;
    }

    reorderTabsInView(orderedTabs) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getUI !== 'function') {
            return false;
        }
        let tabContainerUI = tabContainer.getUI();
        if (tabContainerUI == null || typeof tabContainerUI.reorderTabs !== 'function') {
            return false;
        }
        return tabContainerUI.reorderTabs(this, orderedTabs);
    }

    restoreSelectionByTabId(tabId) {
        if (typeof tabId === 'string' && tabId.length > 0) {
            if (this.selectTabById(tabId)) {
                return;
            }
        }
        this.syncSelectionAfterMutation();
    }

    syncSelectionAfterMutation() {
        let selectedModel = this.getSelectedModel();
        if (selectedModel == null) {
            return;
        }
        let index = this.getSelectedTabIndex();
        if (index !== -1) {
            return;
        }
        let count = this.countTabs();
        if (count === 0) {
            if (typeof selectedModel.clearSelection === 'function') {
                selectedModel.clearSelection();
            } else if (typeof selectedModel.setSelectedIndex === 'function') {
                selectedModel.setSelectedIndex(-1);
            }
            return;
        }
        if (typeof selectedModel.setSelectedIndex === 'function') {
            selectedModel.setSelectedIndex(0);
        }
    }

    syncSelectionAfterRemoval(removedIndex, removedTabId, previousSelectedId) {
        let selectedModel = this.getSelectedModel();
        if (selectedModel == null) {
            return;
        }

        let count = this.countTabs();
        if (count === 0) {
            if (typeof selectedModel.clearSelection === 'function') {
                selectedModel.clearSelection();
            } else if (typeof selectedModel.setSelectedIndex === 'function') {
                selectedModel.setSelectedIndex(-1);
            }
            return;
        }

        if (previousSelectedId != null && previousSelectedId !== removedTabId) {
            this.selectTabById(previousSelectedId);
            return;
        }

        let nextIndex = removedIndex >= count ? count - 1 : removedIndex;
        if (nextIndex < 0) {
            nextIndex = 0;
        }
        this.selectTab(nextIndex);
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
            if (oldModel != null && typeof oldModel.removeStateChangedListener === 'function') {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            if (newModel != null && typeof newModel.addStateChangedListener === 'function') {
                newModel.addStateChangedListener(this);
            }
        } else if (name === this.component.contextSupport.COMPONENT_ADDED
            || name === this.component.contextSupport.COMPONENT_REMOVED
            || name === 'TAB_CONTAINER_CHANGED') {
            this.component.syncTabsModelFromComponents();
        }
        this.component.transform(this.component);
    }

    stateChanged(event) {
        this.component.transform(this.component);
    }

}
