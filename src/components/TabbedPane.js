import Container from "./Container";
import TabbedPaneUI from "./ui/TabbedPaneUI";
import PropertyEvent from "./event/PropertyEvent";
import ComponentEvent from "./event/ComponentEvent";
import Tab from "./Tab";
import TabContainer from "./TabContainer";
import TabContentHost, {applyHostedContentContext} from "./TabContentHost";
import {
    TABBED_PANE_CLOSE_MODES,
    TABBED_PANE_DEFAULT_CLOSE_MODE,
    normalizeTabbedPaneCloseMode
} from "./TabbedPaneCloseModes";
import {
    createTabbedPaneFactJobMessage,
    createTabbedPaneIntentJobMessage,
    enrichTabbedPaneIntentTransportDescriptors,
    TABBED_PANE_ACTIVE_CONTEXT_CHANGED,
    TABBED_PANE_CLOSE_TAB,
    TABBED_PANE_MOVE_TAB,
    TABBED_PANE_SELECT_TAB,
    TABBED_PANE_UPDATE_TAB
} from "./TabbedPaneIntentNames";

export const TABBED_PANE_CONTEXTS_CHANGED = "TABBED_PANE_CONTEXTS_CHANGED";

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

function detachHostedComponentForTransfer(owner, component) {
    if (!isHostedComponent(component) || component.getParent() !== owner) {
        return false;
    }

    if (typeof component.setDomReparenting === "function") {
        component.setDomReparenting(true);
    }
    try {
        return owner.removeComponent(component) === component;
    } finally {
        if (typeof component.setDomReparenting === "function") {
            component.setDomReparenting(false);
        }
    }
}

function normalizeNonEmptyString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function cloneConfigValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneConfigValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneConfigValue(value[key]);
        }
        return result;
    }

    return value;
}

function isPlainConfigObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

function resolveStateConfig(input = null) {
    return isPlainConfigObject(input) && isPlainConfigObject(input.state)
        ? input.state
        : null;
}

function createOpenContextOptions(input = {}, select = true) {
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
    options.select = select !== false;
    return options;
}

function hasConfigKeys(value) {
    return value != null && typeof value === "object" && Object.keys(value).length > 0;
}

function createComponentNodeConfig(component = null) {
    if (component == null || typeof component.toConfig !== "function") {
        return null;
    }

    let config = component.toConfig();
    if (!isPlainConfigObject(config)) {
        return null;
    }

    let result = cloneConfigValue(config);
    delete result.role;
    return result;
}

function createContextStateConfig(descriptor = null, content = null) {
    if (!isPlainConfigObject(descriptor) || normalizeNonEmptyString(descriptor.contextId) == null) {
        return null;
    }

    let state = {
        contextId: descriptor.contextId
    };

    let title = normalizeNonEmptyString(descriptor.label);
    if (title != null) {
        state.title = title;
    }
    if (Object.prototype.hasOwnProperty.call(descriptor, "icon") && descriptor.icon != null) {
        state.icon = cloneConfigValue(descriptor.icon);
    }
    if (descriptor.closable === false) {
        state.closable = false;
    }
    if (descriptor.dirty === true) {
        state.dirty = true;
    }
    let tooltip = normalizeNonEmptyString(descriptor.tooltip);
    if (tooltip != null && tooltip !== title) {
        state.tooltip = tooltip;
    }
    if (hasConfigKeys(descriptor.contextData)) {
        state.contextData = cloneConfigValue(descriptor.contextData);
    }

    let contentConfig = createComponentNodeConfig(content);
    if (contentConfig != null) {
        state.content = contentConfig;
    }

    return state;
}

function createOpenContextInputFromState(contextState = null, content = null) {
    if (!isPlainConfigObject(contextState)) {
        return null;
    }

    let contextId = normalizeNonEmptyString(contextState.contextId);
    if (contextId == null) {
        return null;
    }

    let input = {
        contextId: contextId,
        select: false
    };

    if (Object.prototype.hasOwnProperty.call(contextState, "title")) {
        input.title = contextState.title;
    }
    if (Object.prototype.hasOwnProperty.call(contextState, "icon")) {
        input.icon = contextState.icon;
    }
    if (Object.prototype.hasOwnProperty.call(contextState, "closable")) {
        input.closable = contextState.closable;
    }
    if (Object.prototype.hasOwnProperty.call(contextState, "dirty")) {
        input.dirty = contextState.dirty;
    }
    if (Object.prototype.hasOwnProperty.call(contextState, "tooltip")) {
        input.tooltip = contextState.tooltip;
    }
    if (Object.prototype.hasOwnProperty.call(contextState, "contextData")) {
        input.contextData = contextState.contextData;
    }
    if (content != null) {
        input.content = content;
    }

    return input;
}

function getDescriptorContextId(descriptor = null) {
    return descriptor != null && typeof descriptor.contextId === "string" && descriptor.contextId.length > 0
        ? descriptor.contextId
        : null;
}

function isClosableContextDescriptor(descriptor = null) {
    return descriptor != null && descriptor.closable !== false && descriptor.disabled !== true;
}

function isReadOnlyContextDescriptor(descriptor = null) {
    if (descriptor == null) {
        return false;
    }
    if (descriptor.readOnly === true) {
        return true;
    }
    return descriptor.contextData != null
        && typeof descriptor.contextData === "object"
        && descriptor.contextData.readOnly === true;
}

function assertContentHostContract(contentHost) {
    let methods = [
        "sync",
        "getContentComponents",
        "get",
        "register",
        "unregister",
        "clear",
        "setOwner",
        "setTabApiFactory",
        "setContextFactory",
        "setSharedEditorComponent"
    ];

    for (let i = 0; i < methods.length; i++) {
        if (typeof contentHost[methods[i]] !== "function") {
            throw new Error("TabbedPane contentHost must implement the TabContentHost contract");
        }
    }
}

function notifyHostedContentLayoutChanged(component) {
    if (!isHostedComponent(component)) {
        return false;
    }

    if (typeof component.notifyLayoutChanged === "function") {
        component.notifyLayoutChanged();
        return true;
    }

    if (typeof component.onLayoutChanged === "function") {
        component.onLayoutChanged();
        return true;
    }

    return false;
}

function resolveHostedComponentElement(component) {
    if (typeof Element === "undefined") {
        return null;
    }
    let html = component != null && typeof component.getHtml === "function"
        ? component.getHtml()
        : null;
    if (html == null) {
        return null;
    }
    if (typeof html.get === "function") {
        let element = html.get();
        return element instanceof Element ? element : null;
    }
    return html instanceof Element ? html : null;
}

export default class TabbedPane extends Container {

    constructor() {
        super();
        this.tabContainer = new TabContainer();
        this.contentHost = new TabContentHost({owner: this});
        this.contentSwitchStrategy = TABBED_PANE_CONTENT_SWITCH_STRATEGIES.RETAIN_MOUNTED;
        this.closeMode = TABBED_PANE_DEFAULT_CLOSE_MODE;
        this.sharedEditorComponent = null;
        this.boundSelectedModel = null;
        this.name = 'TabbedPane';
        this.tabSelectionRequestHandler = this.handleTabSelectionRequest.bind(this);
        this.tabCloseRequestHandler = this.handleTabCloseRequest.bind(this);
        this.tabMoveToNewGroupRequestHandler = this.handleTabMoveToNewGroupRequest.bind(this);
        this.tabMoveToNewGroupAvailabilityHandler = this.handleCanMoveTabToNewGroupRequest.bind(this);
        this.tabSplitViewRequestHandler = this.handleTabSplitViewRequest.bind(this);
        this.tabSplitViewAvailabilityHandler = this.handleCanSplitTabViewRequest.bind(this);
        this.tabMoveToAdjacentGroupRequestHandler = this.handleTabMoveToAdjacentGroupRequest.bind(this);
        this.tabMoveToAdjacentGroupAvailabilityHandler = this.handleCanMoveTabToAdjacentGroupRequest.bind(this);
        this.selectedModelListener = {
            stateChanged: this.handleSelectedModelStateChanged.bind(this)
        };

        this.configureContentHost(this.contentHost);
        this.init();
        this.setTabContainer(this.tabContainer);
    }

    init() {
        this.setUI(TabbedPaneUI.createUi(this));
    }

    configureContentHost(contentHost) {
        if (contentHost == null) {
            return;
        }

        contentHost.setOwner(this);
        contentHost.setTabApiFactory((tabId) => this.createContextApi(tabId));
        contentHost.setContextFactory((tabId, content) => this.createSharedEditorContext(tabId, content));
        contentHost.setSharedEditorComponent(this.sharedEditorComponent);
    }

    setContentHost(contentHost) {
        let normalized = contentHost == null ? null : contentHost;
        if (normalized != null) {
            assertContentHostContract(normalized);
        }

        let oldValue = this.contentHost;
        if (oldValue === normalized && (normalized == null || normalized.getParent() === this)) {
            return false;
        }

        if (oldValue != null) {
            this.detachHostedContent(oldValue);
            oldValue.clear();
            oldValue.setOwner(null);
            this.clearAllContextHeaderControls();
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
        if (oldValue != null
            && oldValue !== normalized
            && typeof oldValue.getSelectionRequestHandler === "function"
            && oldValue.getSelectionRequestHandler() === this.tabSelectionRequestHandler
            && typeof oldValue.setSelectionRequestHandler === "function") {
            oldValue.setSelectionRequestHandler(null);
        }
        if (oldValue != null
            && oldValue !== normalized
            && typeof oldValue.getCloseRequestHandler === "function"
            && oldValue.getCloseRequestHandler() === this.tabCloseRequestHandler
            && typeof oldValue.setCloseRequestHandler === "function") {
            oldValue.setCloseRequestHandler(null);
        }
        if (oldValue != null
            && oldValue !== normalized
            && typeof oldValue.getMoveToNewGroupRequestHandler === "function"
            && oldValue.getMoveToNewGroupRequestHandler() === this.tabMoveToNewGroupRequestHandler
            && typeof oldValue.setMoveToNewGroupRequestHandler === "function") {
            oldValue.setMoveToNewGroupRequestHandler(null);
        }
        if (oldValue != null
            && oldValue !== normalized
            && typeof oldValue.getMoveToNewGroupAvailabilityHandler === "function"
            && oldValue.getMoveToNewGroupAvailabilityHandler() === this.tabMoveToNewGroupAvailabilityHandler
            && typeof oldValue.setMoveToNewGroupAvailabilityHandler === "function") {
            oldValue.setMoveToNewGroupAvailabilityHandler(null);
        }
        if (oldValue != null
            && oldValue !== normalized
            && typeof oldValue.getSplitViewRequestHandler === "function"
            && oldValue.getSplitViewRequestHandler() === this.tabSplitViewRequestHandler
            && typeof oldValue.setSplitViewRequestHandler === "function") {
            oldValue.setSplitViewRequestHandler(null);
        }
        if (oldValue != null
            && oldValue !== normalized
            && typeof oldValue.getSplitViewAvailabilityHandler === "function"
            && oldValue.getSplitViewAvailabilityHandler() === this.tabSplitViewAvailabilityHandler
            && typeof oldValue.setSplitViewAvailabilityHandler === "function") {
            oldValue.setSplitViewAvailabilityHandler(null);
        }
        if (oldValue != null
            && oldValue !== normalized
            && typeof oldValue.getMoveToAdjacentGroupRequestHandler === "function"
            && oldValue.getMoveToAdjacentGroupRequestHandler() === this.tabMoveToAdjacentGroupRequestHandler
            && typeof oldValue.setMoveToAdjacentGroupRequestHandler === "function") {
            oldValue.setMoveToAdjacentGroupRequestHandler(null);
        }
        if (oldValue != null
            && oldValue !== normalized
            && typeof oldValue.getMoveToAdjacentGroupAvailabilityHandler === "function"
            && oldValue.getMoveToAdjacentGroupAvailabilityHandler() === this.tabMoveToAdjacentGroupAvailabilityHandler
            && typeof oldValue.setMoveToAdjacentGroupAvailabilityHandler === "function") {
            oldValue.setMoveToAdjacentGroupAvailabilityHandler(null);
        }

        this.tabContainer = normalized;
        if (this.tabContainer != null && this.tabContainer.getParent() !== this) {
            this.addTo("tabContainer", this.tabContainer);
        }
        if (this.tabContainer != null && typeof this.tabContainer.setSelectionRequestHandler === "function") {
            this.tabContainer.setSelectionRequestHandler(this.tabSelectionRequestHandler);
        }
        if (this.tabContainer != null && typeof this.tabContainer.setCloseRequestHandler === "function") {
            this.tabContainer.setCloseRequestHandler(this.tabCloseRequestHandler);
        }
        if (this.tabContainer != null && typeof this.tabContainer.setMoveToNewGroupRequestHandler === "function") {
            this.tabContainer.setMoveToNewGroupRequestHandler(this.tabMoveToNewGroupRequestHandler);
        }
        if (this.tabContainer != null && typeof this.tabContainer.setMoveToNewGroupAvailabilityHandler === "function") {
            this.tabContainer.setMoveToNewGroupAvailabilityHandler(this.tabMoveToNewGroupAvailabilityHandler);
        }
        if (this.tabContainer != null && typeof this.tabContainer.setSplitViewRequestHandler === "function") {
            this.tabContainer.setSplitViewRequestHandler(this.tabSplitViewRequestHandler);
        }
        if (this.tabContainer != null && typeof this.tabContainer.setSplitViewAvailabilityHandler === "function") {
            this.tabContainer.setSplitViewAvailabilityHandler(this.tabSplitViewAvailabilityHandler);
        }
        if (this.tabContainer != null && typeof this.tabContainer.setMoveToAdjacentGroupRequestHandler === "function") {
            this.tabContainer.setMoveToAdjacentGroupRequestHandler(this.tabMoveToAdjacentGroupRequestHandler);
        }
        if (this.tabContainer != null && typeof this.tabContainer.setMoveToAdjacentGroupAvailabilityHandler === "function") {
            this.tabContainer.setMoveToAdjacentGroupAvailabilityHandler(this.tabMoveToAdjacentGroupAvailabilityHandler);
        }
        if (this.tabContainer != null && typeof this.tabContainer.setCloseMode === "function") {
            this.tabContainer.setCloseMode(this.getCloseMode());
        }

        if (this.tabContainer != null) {
            let tabsOverride = this.getRoleOverride('tabContainer');
            if (tabsOverride != null && typeof this.tabContainer.setRoleOverride === "function") {
                this.tabContainer.setRoleOverride('tabs', tabsOverride);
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

    handleTabSelectionRequest(tabId) {
        return this.requestSelectContext(tabId);
    }

    handleTabCloseRequest(tabId) {
        return this.requestCloseContext(tabId);
    }

    handleTabMoveToNewGroupRequest(tabId, options = {}) {
        return this.requestMoveContextToNewGroup(tabId, options);
    }

    handleCanMoveTabToNewGroupRequest(tabId, options = {}) {
        return this.canMoveContextToNewGroup(tabId, options);
    }

    handleTabSplitViewRequest(tabId, options = {}) {
        return this.requestSplitContextView(tabId, options);
    }

    handleCanSplitTabViewRequest(tabId, options = {}) {
        return this.canSplitContextView(tabId, options);
    }

    handleTabMoveToAdjacentGroupRequest(tabId, options = {}) {
        return this.requestMoveContextToAdjacentGroup(tabId, options);
    }

    handleCanMoveTabToAdjacentGroupRequest(tabId, options = {}) {
        return this.canMoveContextToAdjacentGroup(tabId, options);
    }

    getContentSwitchStrategy() {
        return this.contentSwitchStrategy;
    }

    getContentSwitchStrategies() {
        return TABBED_PANE_CONTENT_SWITCH_STRATEGIES;
    }

    getCloseMode() {
        return this.closeMode;
    }

    getCloseModes() {
        return TABBED_PANE_CLOSE_MODES;
    }

    setCloseMode(closeMode) {
        let normalized = normalizeTabbedPaneCloseMode(closeMode);
        let oldValue = this.closeMode;
        if (oldValue === normalized) {
            return false;
        }

        this.closeMode = normalized;
        let tabContainer = this.getTabContainer();
        if (tabContainer != null && typeof tabContainer.setCloseMode === "function") {
            tabContainer.setCloseMode(normalized);
        }

        let event = new PropertyEvent(this, "CLOSE_MODE_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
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

    getName() {
        return "TabbedPane";
    }

    getType() {
        return "system";
    }

    setRuntimeTransportDescriptors(transport = null) {
        let descriptors = super.setRuntimeTransportDescriptors(transport);
        this.runtimeTransportDescriptors = enrichTabbedPaneIntentTransportDescriptors(descriptors, {
            room: this.getRuntimeRoom()
        });
        return this.runtimeTransportDescriptors;
    }

    getTransportMessageDescriptors() {
        return enrichTabbedPaneIntentTransportDescriptors(super.getTransportMessageDescriptors(), {
            room: this.getRuntimeRoom()
        });
    }

    requestIntent(name, meta = {}, fallback = null) {
        return this.requestRuntimeIntent(name, meta, createTabbedPaneIntentJobMessage, fallback);
    }

    requestSelectContext(reference) {
        let contextId = this.resolveContextId(reference);
        if (contextId == null) {
            return false;
        }

        return this.requestIntent(TABBED_PANE_SELECT_TAB, {
            contextId: contextId
        }, () => this.getActiveContextId() === contextId || this.selectContext(contextId));
    }

    requestCloseContext(reference) {
        let contextId = this.resolveContextId(reference);
        if (contextId == null || !this.isContextClosable(contextId)) {
            return false;
        }

        return this.requestIntent(TABBED_PANE_CLOSE_TAB, {
            contextId: contextId
        }, () => this.closeContext(contextId));
    }

    requestCloseContexts(references = []) {
        let input = Array.isArray(references) ? references : [references];
        let closedCount = 0;
        let visited = new Set();

        for (let i = 0; i < input.length; i++) {
            let contextId = this.resolveContextId(input[i]);
            if (contextId == null || visited.has(contextId)) {
                continue;
            }
            visited.add(contextId);

            if (this.requestCloseContext(contextId)) {
                closedCount++;
            }
        }

        return closedCount;
    }

    requestCloseOtherContexts(reference) {
        let contextId = this.resolveContextId(reference);
        if (contextId == null) {
            return 0;
        }

        return this.requestCloseContexts(
            this.getContextDescriptors()
                .filter((descriptor) => getDescriptorContextId(descriptor) !== contextId)
                .filter(isClosableContextDescriptor)
                .map(getDescriptorContextId)
        );
    }

    requestCloseAllContexts() {
        return this.requestCloseContexts(
            this.getContextDescriptors()
                .filter(isClosableContextDescriptor)
                .map(getDescriptorContextId)
        );
    }

    requestCloseGroupContexts() {
        return this.requestCloseAllContexts();
    }

    requestCloseUnmodifiedContexts() {
        return this.requestCloseContexts(
            this.getContextDescriptors()
                .filter(isClosableContextDescriptor)
                .filter((descriptor) => descriptor.dirty !== true)
                .map(getDescriptorContextId)
        );
    }

    requestCloseContextsLeftOf(reference) {
        return this.requestCloseContextsAround(reference, "left");
    }

    requestCloseContextsRightOf(reference) {
        return this.requestCloseContextsAround(reference, "right");
    }

    requestCloseReadOnlyContexts() {
        return this.requestCloseContexts(
            this.getContextDescriptors()
                .filter(isClosableContextDescriptor)
                .filter(isReadOnlyContextDescriptor)
                .map(getDescriptorContextId)
        );
    }

    requestCloseContextsAround(reference, direction) {
        let contextId = this.resolveContextId(reference);
        if (contextId == null) {
            return 0;
        }

        let descriptors = this.getContextDescriptors();
        let index = descriptors.findIndex((descriptor) => getDescriptorContextId(descriptor) === contextId);
        if (index === -1) {
            return 0;
        }

        let slice = direction === "right"
            ? descriptors.slice(index + 1)
            : descriptors.slice(0, index);

        return this.requestCloseContexts(
            slice
                .filter(isClosableContextDescriptor)
                .map(getDescriptorContextId)
        );
    }

    requestMoveContext(sourceReference, targetReference, position = "before") {
        let sourceContextId = this.resolveContextId(sourceReference);
        let targetContextId = this.resolveContextId(targetReference);
        if (sourceContextId == null || targetContextId == null) {
            return false;
        }

        return this.requestIntent(TABBED_PANE_MOVE_TAB, {
            sourceTabId: sourceContextId,
            targetTabId: targetContextId,
            position: position
        }, () => this.moveContext(sourceContextId, targetContextId, position));
    }

    requestMoveContextToIndex(reference, index) {
        let contextId = this.resolveContextId(reference);
        if (contextId == null || !Number.isInteger(index) || this.getContextDescriptorAt(index) == null) {
            return false;
        }

        return this.requestIntent(TABBED_PANE_MOVE_TAB, {
            contextId: contextId,
            toIndex: index
        }, () => this.moveContextToIndex(contextId, index));
    }

    canMoveContextToNewGroup(reference, options = {}) {
        let contextId = this.resolveContextId(reference);
        let descriptor = this.getContextDescriptorById(contextId);
        let parent = this.resolveContextGroupOperationParent(options, "canMoveTabbedPaneContextToNewGroup");
        if (descriptor == null
            || descriptor.disabled === true
            || parent == null
            || typeof parent.moveTabbedPaneContextToNewGroup !== "function") {
            return false;
        }
        if (typeof parent.canMoveTabbedPaneContextToNewGroup === "function") {
            return parent.canMoveTabbedPaneContextToNewGroup(this, contextId, options);
        }
        return true;
    }

    requestMoveContextToNewGroup(reference, options = {}) {
        let contextId = this.resolveContextId(reference);
        if (!this.canMoveContextToNewGroup(contextId, options)) {
            return false;
        }

        let parent = this.resolveContextGroupOperationParent(options, "moveTabbedPaneContextToNewGroup");
        let source = options != null && typeof options === "object" ? options : {};
        let moved = parent.moveTabbedPaneContextToNewGroup(this, contextId, {
            anchorTabbedPane: source.anchorTabbedPane,
            paneId: source.paneId,
            pane: source.pane,
            orientation: source.orientation,
            position: source.position === "before" ? "before" : "after",
            select: source.select
        });
        return moved != null;
    }

    canSplitContextView(reference, options = {}) {
        let contextId = this.resolveContextId(reference);
        let descriptor = this.getContextDescriptorById(contextId);
        let parent = this.getParent();
        return descriptor != null
            && descriptor.disabled !== true
            && parent != null
            && typeof parent.canSplitTabbedPaneContextView === "function"
            && parent.canSplitTabbedPaneContextView(this, contextId, options);
    }

    requestSplitContextView(reference, options = {}) {
        let contextId = this.resolveContextId(reference);
        if (!this.canSplitContextView(contextId, options)) {
            return false;
        }

        let parent = this.getParent();
        let source = options != null && typeof options === "object" ? options : {};
        let split = parent.splitTabbedPaneContextView(this, contextId, {
            paneId: source.paneId,
            pane: source.pane,
            orientation: source.orientation,
            position: source.position === "before" ? "before" : "after",
            contextId: source.contextId,
            select: source.select
        });
        return split != null;
    }

    canMoveContextToAdjacentGroup(reference, options = {}) {
        let contextId = this.resolveContextId(reference);
        let descriptor = this.getContextDescriptorById(contextId);
        let parent = this.resolveContextGroupOperationParent(options, "canMoveTabbedPaneContextToAdjacentGroup");
        return descriptor != null
            && descriptor.disabled !== true
            && parent != null
            && typeof parent.canMoveTabbedPaneContextToAdjacentGroup === "function"
            && parent.canMoveTabbedPaneContextToAdjacentGroup(this, contextId, options);
    }

    requestMoveContextToAdjacentGroup(reference, options = {}) {
        let contextId = this.resolveContextId(reference);
        if (!this.canMoveContextToAdjacentGroup(contextId, options)) {
            return false;
        }

        let parent = this.resolveContextGroupOperationParent(options, "moveTabbedPaneContextToAdjacentGroup");
        let source = options != null && typeof options === "object" ? options : {};
        let moved = parent.moveTabbedPaneContextToAdjacentGroup(this, contextId, {
            paneId: source.paneId,
            targetTabbedPane: source.targetTabbedPane,
            index: source.index,
            position: source.position === "before" ? "before" : "after",
            select: source.select
        });
        return moved != null;
    }

    resolveContextGroupOperationParent(options = {}, methodName = null) {
        let source = options != null && typeof options === "object" ? options : {};
        let candidates = [];
        if (source.anchorTabbedPane instanceof TabbedPane) {
            candidates.push(source.anchorTabbedPane.getParent());
        }
        if (source.targetTabbedPane instanceof TabbedPane) {
            candidates.push(source.targetTabbedPane.getParent());
        }
        candidates.push(this.getParent());

        for (let i = 0; i < candidates.length; i++) {
            let candidate = candidates[i];
            if (candidate != null
                && (methodName == null || typeof candidate[methodName] === "function")) {
                return candidate;
            }
        }
        return null;
    }

    requestUpdateContext(reference, patch) {
        let contextId = this.resolveContextId(reference);
        if (contextId == null || patch == null || typeof patch !== "object") {
            return false;
        }

        return this.requestIntent(TABBED_PANE_UPDATE_TAB, {
            contextId: contextId,
            patch: cloneConfigValue(patch)
        }, () => this.updateContext(contextId, patch));
    }

    setTabSpaceOverride(selector) {
        if (this.tabContainer != null && typeof this.tabContainer.setRoleOverride === "function") {
            this.tabContainer.setRoleOverride('tabs', selector);
        }
        this.setRoleOverride('tabContainer', selector);
    }

    setEditorSpaceOverride(selector) {
        this.setRoleOverride('editor', selector);
    }

    getActiveContextId() {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getSelectedTabId !== "function") {
            return null;
        }
        return tabContainer.getSelectedTabId();
    }

    getDisabledContextIds() {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getDisabledTabIds !== "function") {
            return [];
        }
        return tabContainer.getDisabledTabIds();
    }

    addDisabledContextIds(contextIds = []) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.addDisabledTabIds !== "function") {
            return false;
        }
        return tabContainer.addDisabledTabIds(contextIds);
    }

    clearDisabledContextIds() {
        let tabContainer = this.getTabContainer();
        let selectedModel = tabContainer != null && typeof tabContainer.getSelectedModel === "function"
            ? tabContainer.getSelectedModel()
            : null;
        if (selectedModel == null || typeof selectedModel.clearDisabled !== "function") {
            return false;
        }
        return selectedModel.clearDisabled();
    }

    hasContext(contextId) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.hasTab !== "function") {
            return false;
        }
        return tabContainer.hasTab(contextId);
    }

    isContextClosable(reference) {
        let contextId = this.resolveContextId(reference);
        let tabContainer = this.getTabContainer();
        return contextId != null &&
            tabContainer != null &&
            typeof tabContainer.isTabClosable === "function" &&
            tabContainer.isTabClosable(contextId);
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

    openContext(input = {}) {
        let source = input != null && typeof input === "object" ? input : {};
        let previousDescriptors = this.getContextDescriptors();
        let content = Object.prototype.hasOwnProperty.call(source, "content")
            ? source.content
            : Object.prototype.hasOwnProperty.call(source, "component")
                ? source.component
                : null;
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
                contextId: null
            };
        }

        let tab = new Tab();
        let contextId = normalizeNonEmptyString(source.contextId)
            || normalizeNonEmptyString(source.id)
            || normalizeNonEmptyString(source.tabId);
        if (contextId != null) {
            tab.setContextId(contextId);
        }

        let mergedOptions = createOpenContextOptions(optionSource, select);

        let result = Number.isInteger(index)
            ? tabContainer.insertTab(index, tab, mergedOptions)
            : tabContainer.addTab(tab, mergedOptions);

        if (result != null && typeof result.tabId === "string" && this.contentHost != null && isHostedComponent(content)) {
            let previousContent = this.contentHost.get(result.tabId);
            if (previousContent != null && previousContent !== content) {
                this.syncHostedComponentMount(previousContent, false);
                this.clearContextHeaderControls(result.tabId);
            }
            this.contentHost.register(result.tabId, content);
        }

        this.syncContentHost();
        this.fireContextDescriptorsChanged(previousDescriptors, "open", {
            contextId: result != null ? result.tabId : null
        });
        return {
            index: result != null ? result.index : -1,
            contextId: result != null ? result.tabId : null
        };
    }

    closeContext(contextId, options = {}) {
        let force = options != null && typeof options === "object" && options.force === true;
        if (!force && !this.isContextClosable(contextId)) {
            return false;
        }

        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.removeTabById !== "function") {
            return false;
        }

        let previousDescriptors = this.getContextDescriptors();
        let removedContent = this.contentHost != null && typeof this.contentHost.unregister === "function"
            ? this.contentHost.unregister(contextId)
            : null;
        let removed = tabContainer.removeTabById(contextId);
        if (removed == null) {
            if (removedContent != null && typeof this.contentHost.register === "function") {
                this.contentHost.register(contextId, removedContent);
            }
            return false;
        }

        if (removedContent != null) {
            this.syncHostedComponentMount(removedContent, false);
        }

        this.syncContentHost();
        this.fireContextDescriptorsChanged(previousDescriptors, "close", {
            contextId: contextId
        });
        return true;
    }

    detachContext(contextId, options = {}) {
        let force = options != null && typeof options === "object" && options.force === true;
        let preserveContent = options != null && typeof options === "object" && options.preserveContent === true;
        if (!force && !this.isContextClosable(contextId)) {
            return null;
        }

        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.removeTabById !== "function") {
            return null;
        }

        let index = typeof tabContainer.getTabIndexById === "function"
            ? tabContainer.getTabIndexById(contextId)
            : -1;
        if (index === -1) {
            return null;
        }

        let descriptor = this.getContextDescriptorById(contextId, {
            effectiveClosable: false
        });
        let previousDescriptors = this.getContextDescriptors();
        let content = this.contentHost != null && typeof this.contentHost.unregister === "function"
            ? this.contentHost.unregister(contextId)
            : null;
        let removed = tabContainer.removeTabById(contextId);
        if (removed == null) {
            if (content != null && typeof this.contentHost.register === "function") {
                this.contentHost.register(contextId, content);
            }
            return null;
        }

        if (preserveContent) {
            detachHostedComponentForTransfer(this, content);
        }

        this.syncContentHost();
        this.fireContextDescriptorsChanged(previousDescriptors, "detach", {
            contextId: contextId
        });
        return {
            contextId: contextId,
            descriptor: descriptor,
            content: content,
            index: index
        };
    }

    selectContext(contextId) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.selectTabById !== "function") {
            return false;
        }

        let previousContextId = this.getActiveContextId();
        let selected = tabContainer.selectTabById(contextId);
        if (selected) {
            this.syncContentHost();
            this.publishActiveContextChanged(contextId, previousContextId);
        }
        return selected;
    }

    publishActiveContextChanged(contextId, previousContextId = null) {
        return this.publishRuntimeFact(TABBED_PANE_ACTIVE_CONTEXT_CHANGED, {
            contextId: contextId,
            previousContextId: previousContextId,
            context: this.getContextDescriptorById(contextId)
        }, createTabbedPaneFactJobMessage, {
            priority: 1
        });
    }

    moveContext(sourceContextId, targetContextId, position = "before") {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.moveTabById !== "function") {
            return false;
        }

        let previousDescriptors = this.getContextDescriptors();
        let moved = tabContainer.moveTabById(sourceContextId, targetContextId, position);
        if (moved) {
            this.syncContentHost();
            this.fireContextDescriptorsChanged(previousDescriptors, "move", {
                sourceContextId: sourceContextId,
                targetContextId: targetContextId,
                position: position
            });
        }
        return moved;
    }

    moveContextToIndex(contextId, index) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.moveTabToIndex !== "function") {
            return false;
        }

        let previousDescriptors = this.getContextDescriptors();
        let moved = tabContainer.moveTabToIndex(contextId, index);
        if (moved) {
            this.syncContentHost();
            this.fireContextDescriptorsChanged(previousDescriptors, "move", {
                contextId: contextId,
                index: index
            });
        }
        return moved;
    }

    updateContext(contextId, patch) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null
            || typeof tabContainer.updateTabById !== "function"
            || patch == null
            || typeof patch !== "object") {
            return false;
        }

        let previousDescriptors = this.getContextDescriptors();
        let updated = tabContainer.updateTabById(contextId, patch);
        if (updated) {
            this.syncContentHost();
            this.fireContextDescriptorsChanged(previousDescriptors, "update", {
                contextId: contextId,
                patch: cloneConfigValue(patch)
            });
        }
        return updated;
    }

    fireContextDescriptorsChanged(previousDescriptors = [], reason = null, meta = {}) {
        let nextDescriptors = this.getContextDescriptors();
        let event = new PropertyEvent(
            this,
            TABBED_PANE_CONTEXTS_CHANGED,
            Array.isArray(previousDescriptors) ? previousDescriptors : [],
            {
                reason: reason,
                descriptors: nextDescriptors,
                contextCount: nextDescriptors.length,
                ...(meta != null && typeof meta === "object" ? meta : {})
            }
        );
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getContextDescriptors(options = {}) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTabDescriptors !== "function") {
            return [];
        }
        return tabContainer.getTabDescriptors(options);
    }

    getContextDescriptorById(contextId, options = {}) {
        if (typeof contextId !== "string" || contextId.length < 1) {
            return null;
        }

        let descriptors = this.getContextDescriptors(options);
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i] != null && descriptors[i].contextId === contextId) {
                return descriptors[i];
            }
        }

        return null;
    }

    getContextDescriptorAt(index) {
        if (!Number.isInteger(index) || index < 0) {
            return null;
        }

        let descriptors = this.getContextDescriptors();
        return index < descriptors.length ? descriptors[index] : null;
    }

    getContextIdAt(index) {
        let descriptor = this.getContextDescriptorAt(index);
        return descriptor != null && typeof descriptor.contextId === "string" && descriptor.contextId.length > 0
            ? descriptor.contextId
            : null;
    }

    resolveContextId(reference) {
        if (typeof reference === "string" && reference.length > 0) {
            return reference;
        }

        if (Number.isInteger(reference)) {
            return this.getContextIdAt(reference);
        }

        if (reference == null || typeof reference !== "object") {
            return null;
        }

        let contextId = normalizeNonEmptyString(reference.contextId)
            || normalizeNonEmptyString(reference.tabId)
            || normalizeNonEmptyString(reference.id);
        if (contextId != null) {
            return contextId;
        }

        return Number.isInteger(reference.index)
            ? this.getContextIdAt(reference.index)
            : null;
    }

    getContextComponent(contextId) {
        let contentHost = this.getContentHost();
        if (contentHost == null || typeof contentHost.get !== "function") {
            return null;
        }
        return contentHost.get(contextId);
    }

    notifyLayoutChanged() {
        let activeContextId = this.getActiveContextId();
        let activeComponent = activeContextId != null
            ? this.getContextComponent(activeContextId)
            : null;
        let sharedEditor = this.getSharedEditorComponent();
        let handled = false;

        if (activeComponent != null
            && (typeof activeComponent.isVisible !== "function" || activeComponent.isVisible())) {
            handled = notifyHostedContentLayoutChanged(activeComponent) || handled;
        }
        if (sharedEditor != null
            && sharedEditor !== activeComponent
            && (typeof sharedEditor.isVisible !== "function" || sharedEditor.isVisible())) {
            handled = notifyHostedContentLayoutChanged(sharedEditor) || handled;
        }

        return handled;
    }

    setContextHeaderControls(contextId, components = []) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.setTabHeaderControls !== "function") {
            return false;
        }
        return tabContainer.setTabHeaderControls(contextId, components);
    }

    clearContextHeaderControls(contextId) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.clearTabHeaderControls !== "function") {
            return false;
        }
        return tabContainer.clearTabHeaderControls(contextId);
    }

    clearAllContextHeaderControls() {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.clearAllTabHeaderControls !== "function") {
            return false;
        }
        return tabContainer.clearAllTabHeaderControls();
    }

    getContextHeaderControls(contextId) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTabHeaderControls !== "function") {
            return [];
        }
        return tabContainer.getTabHeaderControls(contextId);
    }

    createSharedEditorContext(tabId, contentComponent) {
        let descriptor = this.getContextDescriptorById(tabId);
        let contextData = descriptor != null && descriptor.contextData != null && typeof descriptor.contextData === "object"
            ? Object.assign({}, descriptor.contextData)
            : {};
        return {
            tabId: tabId,
            tabApi: this.getContextApi(tabId),
            descriptor: descriptor,
            contextData: contextData,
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
            tabApiFactory: (tabId) => this.createContextApi(tabId),
            contextFactory: (tabId, contentComponent) => this.createSharedEditorContext(tabId, contentComponent),
            sharedEditorComponent: this.getSharedEditorComponent()
        });
        this.applyContentHostState(syncState, contentHost);
        return true;
    }

    getHostedContentComponents(contentHost = this.getContentHost()) {
        if (contentHost == null || typeof contentHost.getContentComponents !== "function") {
            return [];
        }
        return contentHost.getContentComponents();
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
            } else {
                this.ensureHostedComponentDomMounted(component);
            }
            return true;
        }

        if (component.getParent() === this) {
            this.removeComponent(component);
        }
        return true;
    }

    ensureHostedComponentDomMounted(component) {
        if (typeof Element === "undefined") {
            return false;
        }
        let target = typeof this.getRoleTarget === "function"
            ? this.getRoleTarget("editor")
            : null;
        let element = resolveHostedComponentElement(component);
        if (!(target instanceof Element) || !(element instanceof Element) || element.parentNode === target) {
            return false;
        }

        if (typeof component.mountToDom === "function") {
            return component.mountToDom("editor") === true;
        }
        target.appendChild(element);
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
        let contextByComponent = syncState != null && syncState.contextByComponent instanceof Map
            ? syncState.contextByComponent
            : new Map();
        let contentComponents = this.getHostedContentComponents(contentHost);

        for (let i = 0; i < contentComponents.length; i++) {
            let component = contentComponents[i];
            let mounted = mountedComponents.has(component);

            this.syncHostedComponentMount(component, mounted);
            if (contextByComponent.has(component)) {
                applyHostedContentContext(component, contextByComponent.get(component));
            }
            if (typeof component.setVisible === "function") {
                component.setVisible(visibilityByComponent.get(component) === true);
            }
            if (mounted && visibilityByComponent.get(component) === true) {
                notifyHostedContentLayoutChanged(component);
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
            applyHostedContentContext(sharedEditor, syncState.sharedEditorContext || null);
            if (syncState.sharedEditorMounted !== false && syncState.sharedEditorVisible === true) {
                notifyHostedContentLayoutChanged(sharedEditor);
            }
        }
    }

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveStateConfig(object), environment);
    }

    applyStateConfig(state = null, environment = null) {
        if (!isPlainConfigObject(state)) {
            return false;
        }

        if (Object.prototype.hasOwnProperty.call(state, "contentSwitchStrategy")) {
            this.setContentSwitchStrategy(state.contentSwitchStrategy);
        }

        if (Array.isArray(state.contexts)) {
            this.replaceContextsFromState(state.contexts, environment);
        }

        this.clearDisabledContextIds();
        if (Array.isArray(state.contexts)) {
            this.addDisabledContextIds(state.contexts.filter(tab => tab?.disabled === true).map(tab => tab.contextId));
        }
        if (Array.isArray(state.disabledContextIds)) {
            this.addDisabledContextIds(state.disabledContextIds);
        }

        let activeContextId = normalizeNonEmptyString(state.activeContextId);
        if (activeContextId != null) {
            this.selectContext(activeContextId);
        }

        if (Object.prototype.hasOwnProperty.call(state, "closeMode")) {
            this.setCloseMode(state.closeMode);
        }

        this.syncContentHost();
        return true;
    }

    replaceContextsFromState(contextStates = [], environment = null) {
        let descriptors = this.getContextDescriptors().slice();
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i] != null) {
                this.closeContext(descriptors[i].contextId, {force: true});
            }
        }

        for (let i = 0; i < contextStates.length; i++) {
            let contextState = contextStates[i];
            let content = this.createContextContentFromState(contextState, environment);
            let input = createOpenContextInputFromState(contextState, content);
            if (input != null) {
                this.openContext(input);
            }
        }
        return true;
    }

    createContextContentFromState(contextState = null, environment = null) {
        if (!isPlainConfigObject(contextState) || !isPlainConfigObject(contextState.content)) {
            return null;
        }
        if (environment == null || typeof environment.createComponent !== "function") {
            return null;
        }

        let contentConfig = contextState.content;
        let componentName = normalizeNonEmptyString(contentConfig.component);
        if (componentName == null) {
            return null;
        }

        let componentConfig = Object.assign({}, contentConfig);
        delete componentConfig.component;
        delete componentConfig.role;

        let component = environment.createComponent(componentName);
        if (typeof environment.withDefinition === "function") {
            environment.withDefinition(componentConfig, () => {
                component.buildFromEnvironment(environment);
            });
        } else {
            environment.setDefinition(componentConfig);
            component.buildFromEnvironment(environment);
        }

        if (typeof environment.notifyComponentCreated === "function") {
            let event = new ComponentEvent(environment, {parent: this}, "COMPONENT_CREATE", component);
            environment.notifyComponentCreated(event);
        }

        return component;
    }

    getStateEnvironment() {
        let state = {};
        let contentSwitchStrategy = this.getContentSwitchStrategy();
        if (contentSwitchStrategy != null) {
            state.contentSwitchStrategy = contentSwitchStrategy;
        }
        let closeMode = this.getCloseMode();
        if (closeMode !== TABBED_PANE_DEFAULT_CLOSE_MODE) {
            state.closeMode = closeMode;
        }

        let contentHost = this.getContentHost();
        let contexts = this.getContextDescriptors({effectiveClosable: false})
            .map((descriptor) => createContextStateConfig(
                descriptor,
                contentHost != null && typeof contentHost.get === "function"
                    ? contentHost.get(descriptor.contextId)
                    : null
            ))
            .filter(Boolean);
        if (contexts.length > 0) {
            state.contexts = contexts;
        }

        let activeContextId = this.getActiveContextId();
        if (activeContextId != null) {
            state.activeContextId = activeContextId;
        }

        let disabledContextIds = this.getDisabledContextIds();
        if (disabledContextIds.length > 0) {
            state.disabledContextIds = disabledContextIds;
        }

        return Object.keys(state).length > 0 ? state : null;
    }

    toConfig() {
        let env = super.toConfig();
        let hostedContent = new Set(this.getHostedContentComponents());
        let sharedEditor = this.getSharedEditorComponent();
        let children = this.getChildComponents()
            .filter((component) => !(component instanceof TabContainer))
            .filter((component) => !hostedContent.has(component))
            .filter((component) => component !== sharedEditor)
            .map((component) => component.toConfig());
        if (children.length > 0) {
            env.children = children;
        } else {
            delete env.children;
        }

        let state = this.getStateEnvironment();
        if (state != null) {
            env.state = state;
        }
        return env;
    }

    getContextApi(contextId = null) {
        let resolvedContextId = normalizeNonEmptyString(contextId) || this.getActiveContextId();
        if (resolvedContextId == null) {
            return null;
        }

        return this.createContextApi(resolvedContextId);
    }

    createContextApi(contextId) {
        let tabbedPane = this;
        return {
            getContextId() {
                return contextId;
            },
            exists() {
                return tabbedPane.hasContext(contextId);
            },
            select() {
                return tabbedPane.selectContext(contextId);
            },
            close() {
                return tabbedPane.closeContext(contextId);
            },
            moveBefore(targetContextId) {
                return tabbedPane.moveContext(contextId, targetContextId, "before");
            },
            moveAfter(targetContextId) {
                return tabbedPane.moveContext(contextId, targetContextId, "after");
            },
            update(patch) {
                return tabbedPane.updateContext(contextId, patch);
            },
            getDescriptor() {
                return tabbedPane.getContextDescriptorById(contextId);
            },
            getContextComponent() {
                return tabbedPane.getContextComponent(contextId);
            },
            setHeaderControls(components) {
                return tabbedPane.setContextHeaderControls(contextId, components);
            },
            clearHeaderControls() {
                return tabbedPane.clearContextHeaderControls(contextId);
            },
            getHeaderControls() {
                return tabbedPane.getContextHeaderControls(contextId);
            }
        };
    }

}
