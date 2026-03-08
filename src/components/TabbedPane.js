import Container from "./Container";
import ComponentRuntimePolicySupport from "./ComponentRuntimePolicySupport";
import TabbedPaneUI from "./ui/TabbedPaneUI";
import PropertyEvent from "./event/PropertyEvent";
import Tab from "./Tab";
import TabContainer from "./TabContainer";
import TabContentHost, {applySharedEditorContext} from "./TabContentHost";
import SlotSchema from "./SlotSchema";
import TabbedPaneDnDCoordinator from "../dnd/TabbedPaneDnDCoordinator";
import {
    TABBED_PANE_CLOSE_TAB,
    TABBED_PANE_MOVE_TAB,
    TABBED_PANE_SELECT_TAB,
    TABBED_PANE_UPDATE_TAB
} from "./TabbedPaneIntentNames";

export const TABBED_PANE_CONTENT_SWITCH_STRATEGIES = Object.freeze({
    RETAIN_MOUNTED: "retain-mounted",
    ACTIVE_MOUNTED: "active-mounted",
    SHARED_EDITOR: "shared-editor"
});

function isHostedComponent(component) {
    return component != null
        && typeof component === "object"
        && typeof component.getParent === "function";
}

function normalizeNonEmptyString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function resolveTabIdFromReference(tabContainer, reference) {
    if (typeof reference === "string" && reference.length > 0) {
        return reference;
    }

    if (Number.isInteger(reference) && tabContainer != null && typeof tabContainer.getTab === "function") {
        let tab = tabContainer.getTab(reference);
        return tab != null && typeof tab.getId === "function" ? tab.getId() : null;
    }

    if (reference != null && typeof reference === "object") {
        let tabId = normalizeNonEmptyString(reference.tabId) || normalizeNonEmptyString(reference.contextId);
        if (tabId != null) {
            return tabId;
        }

        if (Number.isInteger(reference.index) && tabContainer != null && typeof tabContainer.getTab === "function") {
            let tab = tabContainer.getTab(reference.index);
            return tab != null && typeof tab.getId === "function" ? tab.getId() : null;
        }
    }

    return null;
}

function createOpenTabOptions(input = {}, select = true) {
    let source = input != null && typeof input === "object" ? input : {};
    let options = {};

    if (Object.prototype.hasOwnProperty.call(source, "title")) {
        options.title = source.title;
    }
    if (Object.prototype.hasOwnProperty.call(source, "icon")) {
        options.icon = source.icon;
    }
    if (Object.prototype.hasOwnProperty.call(source, "closable")) {
        options.closable = source.closable;
    }
    if (Object.prototype.hasOwnProperty.call(source, "dirty")) {
        options.dirty = source.dirty;
    }
    if (Object.prototype.hasOwnProperty.call(source, "enabled")) {
        options.enabled = source.enabled;
    }
    if (Object.prototype.hasOwnProperty.call(source, "tooltip")) {
        options.tooltip = source.tooltip;
    }
    if (Object.prototype.hasOwnProperty.call(source, "contextData")) {
        options.contextData = source.contextData;
    }
    if (Object.prototype.hasOwnProperty.call(source, "dndSourceSpec")) {
        options.dndSourceSpec = source.dndSourceSpec;
    }
    if (Object.prototype.hasOwnProperty.call(source, "dndTargetSpec")) {
        options.dndTargetSpec = source.dndTargetSpec;
    }

    options.select = select !== false;
    return options;
}

export default class TabbedPane extends Container {

    constructor() {
        super();
        this.selectorOfTabSpace = null;
        this.selectorOfEditorSpace = null;
        this.selectorOfTabListSpace = null;
        this.tabContainer = new TabContainer();
        this.contentHost = new TabContentHost({owner: this});
        this.contentSwitchStrategy = TABBED_PANE_CONTENT_SWITCH_STRATEGIES.RETAIN_MOUNTED;
        this.sharedEditorComponent = null;
        this.boundSelectedModel = null;
        this.selectedModelListener = {
            stateChanged: this.handleSelectedModelStateChanged.bind(this)
        };

        this.runtimePolicy = new ComponentRuntimePolicySupport(this, {
            markerBase: "TABBED_PANE_RUNTIME",
            includeSubscribe: true
        });
        this.setDnDCoordinator(new TabbedPaneDnDCoordinator());
        this.configureContentHost(this.contentHost);
        this.init();
        this.setTabContainer(this.tabContainer);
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

    configureContentHost(contentHost) {
        if (contentHost == null) {
            return;
        }

        contentHost.setOwner(this);
        contentHost.setTabApiFactory((tabId) => this.createTabApi(tabId));
        contentHost.setContextFactory((tabId, content) => this.createSharedEditorContext(tabId, content));
        contentHost.setSharedEditorComponent(this.sharedEditorComponent);
    }

    setContentHost(contentHost) {
        let normalized = contentHost == null ? null : contentHost;
        if (normalized != null && typeof normalized.sync !== "function") {
            throw new Error("TabbedPane contentHost must implement sync(...)");
        }

        let oldValue = this.contentHost;
        if (oldValue === normalized && (normalized == null || normalized.getParent() === this)) {
            return false;
        }

        if (oldValue != null) {
            this.detachHostedContent(oldValue);
            oldValue.clear();
            oldValue.setOwner(null);
        }

        this.contentHost = normalized;
        if (this.contentHost != null) {
            this.configureContentHost(this.contentHost);
        } else {
            this.syncHostedComponentMount(this.getSharedEditorComponent(), false);
        }

        this.syncContentHost();
        let event = new PropertyEvent(this, "CONTENT_HOST_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getContentHost() {
        return this.contentHost;
    }

    setTabContainer(tabContainer) {
        let normalized = tabContainer == null ? null : tabContainer;
        if (normalized != null && !(normalized instanceof TabContainer)) {
            throw new Error("TabbedPane tabContainer must be an instance of TabContainer");
        }

        let oldValue = this.tabContainer;
        if (oldValue === normalized && (normalized == null || normalized.getParent() === this)) {
            return false;
        }

        if (oldValue != null && oldValue.getParent() === this) {
            this.removeComponent(oldValue);
        }

        if (oldValue != null && oldValue !== normalized && this.contentHost != null) {
            this.contentHost.clear();
        }

        this.tabContainer = normalized;
        if (this.tabContainer != null && this.tabContainer.getParent() !== this) {
            this.addTo("tabContainer", this.tabContainer);
        }

        if (this.tabContainer != null) {
            if (this.selectorOfTabSpace != null && typeof this.tabContainer.setSpaceSelector === "function") {
                this.tabContainer.setSpaceSelector(this.selectorOfTabSpace);
            }
        }

        let selectedModel = this.tabContainer != null && typeof this.tabContainer.getSelectedModel === "function"
            ? this.tabContainer.getSelectedModel()
            : null;
        this.bindSelectedModel(selectedModel);
        this.syncContentHost();

        let event = new PropertyEvent(this, "TAB_CONTAINER_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getTabContainer() {
        return this.tabContainer;
    }

    getContentSwitchStrategy() {
        return this.contentSwitchStrategy;
    }

    getContentSwitchStrategies() {
        return TABBED_PANE_CONTENT_SWITCH_STRATEGIES;
    }

    normalizeContentSwitchStrategy(strategy) {
        if (strategy === TABBED_PANE_CONTENT_SWITCH_STRATEGIES.ACTIVE_MOUNTED) {
            return TABBED_PANE_CONTENT_SWITCH_STRATEGIES.ACTIVE_MOUNTED;
        }
        if (strategy === TABBED_PANE_CONTENT_SWITCH_STRATEGIES.SHARED_EDITOR) {
            return TABBED_PANE_CONTENT_SWITCH_STRATEGIES.SHARED_EDITOR;
        }
        return TABBED_PANE_CONTENT_SWITCH_STRATEGIES.RETAIN_MOUNTED;
    }

    setContentSwitchStrategy(strategy) {
        let normalized = this.normalizeContentSwitchStrategy(strategy);
        let oldValue = this.contentSwitchStrategy;
        if (oldValue === normalized) {
            return false;
        }

        this.contentSwitchStrategy = normalized;
        this.syncContentHost();

        let event = new PropertyEvent(this, "CONTENT_SWITCH_STRATEGY_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getSharedEditorComponent() {
        return this.sharedEditorComponent;
    }

    setSharedEditorComponent(component = null) {
        let normalized = isHostedComponent(component) ? component : null;
        let oldValue = this.sharedEditorComponent;
        if (oldValue === normalized) {
            return false;
        }

        if (oldValue != null && oldValue.getParent() === this) {
            this.removeComponent(oldValue);
        }

        this.sharedEditorComponent = normalized;
        if (this.contentHost != null) {
            this.contentHost.setSharedEditorComponent(normalized);
        }

        this.syncContentHost();

        let event = new PropertyEvent(this, "SHARED_EDITOR_COMPONENT_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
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

    resolveTabIdFromPayload(payload) {
        return resolveTabIdFromReference(this.getTabContainer(), payload);
    }

    selectByIntentPayload(payload) {
        let tabId = this.resolveTabIdFromPayload(payload);
        if (tabId == null) {
            return false;
        }
        return this.applySelectTabById(tabId);
    }

    closeByIntentPayload(payload) {
        let tabId = this.resolveTabIdFromPayload(payload);
        if (tabId == null) {
            return false;
        }
        return this.applyCloseTabById(tabId);
    }

    moveByIntentPayload(payload) {
        if (payload != null
            && typeof payload.sourceTabId === "string"
            && typeof payload.targetTabId === "string") {
            return this.applyMoveTabById(payload.sourceTabId, payload.targetTabId, payload.position);
        }

        let fromIndex = payload != null && Number.isInteger(payload.fromIndex) ? payload.fromIndex : -1;
        let toIndex = payload != null && Number.isInteger(payload.toIndex) ? payload.toIndex : -1;
        if (fromIndex === -1 || toIndex === -1) {
            return false;
        }

        return this.applyMoveTab(fromIndex, toIndex);
    }

    updateByIntentPayload(payload) {
        if (payload == null || typeof payload !== "object") {
            return false;
        }

        let patch = payload.patch != null && typeof payload.patch === "object" ? payload.patch : null;
        if (patch == null) {
            return false;
        }

        let tabId = this.resolveTabIdFromPayload(payload);
        if (tabId == null) {
            return false;
        }

        return this.applyUpdateTab(tabId, patch);
    }

    getName() {
        return "TabbedPane";
    }

    getType() {
        return "system";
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

    getActiveContextId() {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getSelectedTabId !== "function") {
            return null;
        }
        return tabContainer.getSelectedTabId();
    }

    hasContext(contextId) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.hasTab !== "function") {
            return false;
        }
        return tabContainer.hasTab(contextId);
    }

    bindSelectedModel(model) {
        if (this.boundSelectedModel != null && typeof this.boundSelectedModel.removeStateChangedListener === "function") {
            this.boundSelectedModel.removeStateChangedListener(this.selectedModelListener);
        }

        this.boundSelectedModel = model || null;

        if (this.boundSelectedModel != null && typeof this.boundSelectedModel.addStateChangedListener === "function") {
            this.boundSelectedModel.addStateChangedListener(this.selectedModelListener);
        }
    }

    handleSelectedModelStateChanged() {
        this.syncContentHost();
    }

    createTabFromInput(input) {
        if (input instanceof Tab) {
            return input;
        }
        return new Tab();
    }

    openTab(input = {}) {
        let source = input != null && typeof input === "object" ? input : {};
        let tab = Object.prototype.hasOwnProperty.call(source, "tab") ? source.tab : null;
        let content = Object.prototype.hasOwnProperty.call(source, "content") ? source.content : null;
        let select = source.select !== false;
        if (!Object.prototype.hasOwnProperty.call(source, "select")
            && source.options != null
            && typeof source.options === "object"
            && source.options.select === false) {
            select = false;
        }
        let index = Number.isInteger(source.index) ? source.index : null;
        let optionSource = source.options != null && typeof source.options === "object"
            ? Object.assign({}, source, source.options)
            : source;

        let tabContainer = this.getTabContainer();
        if (tabContainer == null) {
            return {
                index: -1,
                tabId: null,
                tab: null
            };
        }

        let resolvedTab = this.createTabFromInput(tab);
        let mergedOptions = createOpenTabOptions(optionSource, select);

        let result = Number.isInteger(index)
            ? tabContainer.insertTab(index, resolvedTab, mergedOptions)
            : tabContainer.addTab(resolvedTab, mergedOptions);

        if (result != null && typeof result.tabId === "string" && this.contentHost != null && isHostedComponent(content)) {
            let previousContent = this.contentHost.get(result.tabId);
            if (previousContent != null && previousContent !== content) {
                this.syncHostedComponentMount(previousContent, false);
            }
            this.contentHost.register(result.tabId, content);
        }

        this.syncContentHost();
        return result;
    }

    applyCloseTabById(tabId) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.removeTabById !== "function") {
            return false;
        }

        let removed = tabContainer.removeTabById(tabId);
        if (removed == null) {
            return false;
        }

        if (this.contentHost != null) {
            let removedContent = this.contentHost.unregister(tabId);
            if (removedContent != null) {
                this.syncHostedComponentMount(removedContent, false);
            }
        }

        this.syncContentHost();
        return true;
    }

    applySelectTabById(tabId) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.selectTabById !== "function") {
            return false;
        }

        let selected = tabContainer.selectTabById(tabId);
        if (selected) {
            this.syncContentHost();
        }
        return selected;
    }

    applyMoveTab(fromIndex, toIndex) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.moveTab !== "function") {
            return false;
        }

        let moved = tabContainer.moveTab(fromIndex, toIndex);
        if (moved) {
            this.syncContentHost();
        }
        return moved;
    }

    applyMoveTabById(sourceTabId, targetTabId, position = "before") {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.moveTabById !== "function") {
            return false;
        }

        let moved = tabContainer.moveTabById(sourceTabId, targetTabId, position);
        if (moved) {
            this.syncContentHost();
        }
        return moved;
    }

    applyUpdateTab(reference, patch) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || patch == null || typeof patch !== "object") {
            return false;
        }

        let updated = false;
        if (typeof reference === "string" && typeof tabContainer.updateTabById === "function") {
            updated = tabContainer.updateTabById(reference, patch);
        } else if (Number.isInteger(reference) && typeof tabContainer.updateTab === "function") {
            updated = tabContainer.updateTab(reference, patch);
        } else {
            let tabId = resolveTabIdFromReference(tabContainer, reference);
            if (tabId != null && typeof tabContainer.updateTabById === "function") {
                updated = tabContainer.updateTabById(tabId, patch);
            }
        }

        if (updated) {
            this.syncContentHost();
        }
        return updated;
    }

    getTabDescriptors() {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTabDescriptors !== "function") {
            return [];
        }
        return tabContainer.getTabDescriptors();
    }

    getTabDescriptorById(tabId) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return null;
        }

        let descriptors = this.getTabDescriptors();
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i] != null && descriptors[i].contextId === tabId) {
                return descriptors[i];
            }
        }

        return null;
    }

    getContentComponent(tabId) {
        let contentHost = this.getContentHost();
        if (contentHost == null || typeof contentHost.get !== "function") {
            return null;
        }
        return contentHost.get(tabId);
    }

    createSharedEditorContext(tabId, contentComponent) {
        let tabContainer = this.getTabContainer();
        let tab = tabContainer != null && typeof tabContainer.getTabById === "function"
            ? tabContainer.getTabById(tabId)
            : null;
        return {
            tabId: tabId,
            descriptor: this.getTabDescriptorById(tabId),
            contextData: tab != null && typeof tab.getContextData === "function"
                ? tab.getContextData()
                : {},
            tab: tab,
            contentComponent: contentComponent
        };
    }

    syncContentHost() {
        let contentHost = this.getContentHost();
        if (contentHost == null || typeof contentHost.sync !== "function") {
            return false;
        }

        let syncState = contentHost.sync({
            activeTabId: this.getActiveContextId(),
            strategy: this.getContentSwitchStrategy(),
            tabApiFactory: (tabId) => this.createTabApi(tabId),
            contextFactory: (tabId, contentComponent) => this.createSharedEditorContext(tabId, contentComponent),
            sharedEditorComponent: this.getSharedEditorComponent()
        });
        this.applyContentHostState(syncState, contentHost);
        return true;
    }

    getHostedContentComponents(contentHost = this.getContentHost()) {
        if (contentHost == null || typeof contentHost.getComponents !== "function") {
            return [];
        }
        return contentHost.getComponents();
    }

    detachHostedContent(contentHost = this.getContentHost()) {
        let components = this.getHostedContentComponents(contentHost);
        for (let i = 0; i < components.length; i++) {
            let component = components[i];
            if (component != null && component.getParent() === this) {
                this.removeComponent(component);
            }
        }
        return true;
    }

    syncHostedComponentMount(component, mounted) {
        if (!isHostedComponent(component)) {
            return false;
        }

        if (mounted === true) {
            if (component.getParent() !== this) {
                this.addTo("editor", component);
            }
            return true;
        }

        if (component.getParent() === this) {
            this.removeComponent(component);
        }
        return true;
    }

    applyContentHostState(syncState, contentHost = this.getContentHost()) {
        let mountedComponents = syncState != null && syncState.mountedComponents instanceof Set
            ? syncState.mountedComponents
            : new Set(Array.isArray(syncState != null ? syncState.mountedComponents : null)
                ? syncState.mountedComponents
                : []);
        let visibilityByComponent = syncState != null && syncState.visibilityByComponent instanceof Map
            ? syncState.visibilityByComponent
            : new Map();
        let contentComponents = this.getHostedContentComponents(contentHost);

        for (let i = 0; i < contentComponents.length; i++) {
            let component = contentComponents[i];
            let mounted = mountedComponents.has(component);

            this.syncHostedComponentMount(component, mounted);
            if (typeof component.setVisible === "function") {
                component.setVisible(visibilityByComponent.get(component) === true);
            }
        }

        let sharedEditor = syncState != null ? syncState.sharedEditorComponent : null;
        let currentSharedEditor = this.getSharedEditorComponent();
        if (currentSharedEditor != null && currentSharedEditor !== sharedEditor) {
            this.syncHostedComponentMount(currentSharedEditor, false);
        }

        if (sharedEditor != null) {
            this.syncHostedComponentMount(sharedEditor, syncState.sharedEditorMounted !== false);
            if (typeof sharedEditor.setVisible === "function") {
                sharedEditor.setVisible(syncState.sharedEditorVisible === true);
            }
            applySharedEditorContext(sharedEditor, syncState.sharedEditorContext || null);
        }
    }

    getTabApi(tabId = null) {
        let resolvedTabId = normalizeNonEmptyString(tabId) || this.getActiveContextId();
        if (resolvedTabId == null) {
            return null;
        }

        return this.createTabApi(resolvedTabId);
    }

    createTabApi(tabId) {
        let tabbedPane = this;
        return {
            getTabId() {
                return tabId;
            },
            exists() {
                return tabbedPane.hasContext(tabId);
            },
            select() {
                return tabbedPane.applyIntent(TABBED_PANE_SELECT_TAB, {
                    tabId: tabId
                });
            },
            close() {
                return tabbedPane.applyIntent(TABBED_PANE_CLOSE_TAB, {
                    tabId: tabId
                });
            },
            moveBefore(targetTabId) {
                return tabbedPane.applyIntent(TABBED_PANE_MOVE_TAB, {
                    sourceTabId: tabId,
                    targetTabId: targetTabId,
                    position: "before"
                });
            },
            moveAfter(targetTabId) {
                return tabbedPane.applyIntent(TABBED_PANE_MOVE_TAB, {
                    sourceTabId: tabId,
                    targetTabId: targetTabId,
                    position: "after"
                });
            },
            setTitle(title) {
                return tabbedPane.applyIntent(TABBED_PANE_UPDATE_TAB, {
                    tabId: tabId,
                    patch: {
                        title: title
                    }
                });
            },
            setIcon(icon) {
                return tabbedPane.applyIntent(TABBED_PANE_UPDATE_TAB, {
                    tabId: tabId,
                    patch: {
                        icon: icon
                    }
                });
            },
            setTooltip(tooltip) {
                return tabbedPane.applyIntent(TABBED_PANE_UPDATE_TAB, {
                    tabId: tabId,
                    patch: {
                        tooltip: tooltip
                    }
                });
            },
            setClosable(closable) {
                return tabbedPane.applyIntent(TABBED_PANE_UPDATE_TAB, {
                    tabId: tabId,
                    patch: {
                        closable: closable
                    }
                });
            },
            setDirty(dirty) {
                return tabbedPane.applyIntent(TABBED_PANE_UPDATE_TAB, {
                    tabId: tabId,
                    patch: {
                        dirty: dirty
                    }
                });
            },
            setEnabled(enabled) {
                return tabbedPane.applyIntent(TABBED_PANE_UPDATE_TAB, {
                    tabId: tabId,
                    patch: {
                        enabled: enabled
                    }
                });
            },
            update(patch) {
                return tabbedPane.applyIntent(TABBED_PANE_UPDATE_TAB, {
                    tabId: tabId,
                    patch: patch
                });
            },
            getDescriptor() {
                return tabbedPane.getTabDescriptorById(tabId);
            },
            getContentComponent() {
                return tabbedPane.getContentComponent(tabId);
            }
        };
    }

}
