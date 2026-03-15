import Container from "./Container";
import TabbedPaneUI from "./ui/TabbedPaneUI";
import PropertyEvent from "./event/PropertyEvent";
import Tab from "./Tab";
import TabContainer from "./TabContainer";
import TabContentHost, {applySharedEditorContext} from "./TabContentHost";
import SlotSchema from "./SlotSchema";
import TabbedPaneDnDProgram from "../dnd/TabbedPaneDnDProgram";
import {
    WORKSPACE_HOST_CAPABILITY,
    WORKSPACE_HOST_CAPABILITY_DECLARATION
} from "../planning/WorkspaceCapabilityNames";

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
        this.tabContainer = new TabContainer();
        this.contentHost = new TabContentHost({owner: this});
        this.contentSwitchStrategy = TABBED_PANE_CONTENT_SWITCH_STRATEGIES.RETAIN_MOUNTED;
        this.sharedEditorComponent = null;
        this.boundSelectedModel = null;
        this.selectedModelListener = {
            stateChanged: this.handleSelectedModelStateChanged.bind(this)
        };

        this.setDnDCoordinator(new TabbedPaneDnDProgram());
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
        contentHost.setTabApiFactory((tabId) => this.createContextApi(tabId));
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

    getName() {
        return "TabbedPane";
    }

    getType() {
        return "system";
    }

    getCapabilityDeclarations() {
        return [WORKSPACE_HOST_CAPABILITY_DECLARATION];
    }

    getCapabilityApi(capabilityName) {
        if (capabilityName !== WORKSPACE_HOST_CAPABILITY) {
            return null;
        }

        let tabbedPane = this;
        return {
            openContext(input = {}) {
                return tabbedPane.openContext(input);
            },
            closeContext(contextId) {
                return tabbedPane.closeContext(contextId);
            },
            selectContext(contextId) {
                return tabbedPane.selectContext(contextId);
            },
            moveContext(sourceContextId, targetContextId, position = "before") {
                return tabbedPane.moveContext(sourceContextId, targetContextId, position);
            },
            updateContext(contextId, patch) {
                return tabbedPane.updateContext(contextId, patch);
            },
            getContextDescriptors() {
                return tabbedPane.getContextDescriptors();
            },
            getContextApi(contextId = null) {
                return tabbedPane.getContextApi(contextId);
            },
            getActiveContextId() {
                return tabbedPane.getActiveContextId();
            },
            getContextComponent(contextId) {
                return tabbedPane.getContextComponent(contextId);
            },
            getSnapshotHistoryRuntime() {
                return typeof tabbedPane.getSnapshotHistoryRuntime === "function"
                    ? tabbedPane.getSnapshotHistoryRuntime()
                    : null;
            },
            getEditorViews() {
                if (typeof tabbedPane.getEditorViews !== "function") {
                    return [];
                }
                let views = tabbedPane.getEditorViews();
                return Array.isArray(views) ? views : [];
            },
            hasContext(contextId) {
                return tabbedPane.hasContext(contextId);
            }
        };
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

    getSelectorOfTabEndDropSpace() {
        return '[data-ym-role="tabs-end-drop"]';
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

    openContext(input = {}) {
        let source = input != null && typeof input === "object" ? input : {};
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
            tab.setId(contextId);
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
        return {
            index: result != null ? result.index : -1,
            contextId: result != null ? result.tabId : null
        };
    }

    closeContext(contextId) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.removeTabById !== "function") {
            return false;
        }

        let removed = tabContainer.removeTabById(contextId);
        if (removed == null) {
            return false;
        }

        if (this.contentHost != null) {
            let removedContent = this.contentHost.unregister(contextId);
            if (removedContent != null) {
                this.syncHostedComponentMount(removedContent, false);
            }
        }

        this.syncContentHost();
        return true;
    }

    selectContext(contextId) {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.selectTabById !== "function") {
            return false;
        }

        let selected = tabContainer.selectTabById(contextId);
        if (selected) {
            this.syncContentHost();
        }
        return selected;
    }

    moveContext(sourceContextId, targetContextId, position = "before") {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.moveTabById !== "function") {
            return false;
        }

        let moved = tabContainer.moveTabById(sourceContextId, targetContextId, position);
        if (moved) {
            this.syncContentHost();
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

        let updated = tabContainer.updateTabById(contextId, patch);
        if (updated) {
            this.syncContentHost();
        }
        return updated;
    }

    getContextDescriptors() {
        let tabContainer = this.getTabContainer();
        if (tabContainer == null || typeof tabContainer.getTabDescriptors !== "function") {
            return [];
        }
        return tabContainer.getTabDescriptors();
    }

    getContextDescriptorById(contextId) {
        if (typeof contextId !== "string" || contextId.length < 1) {
            return null;
        }

        let descriptors = this.getContextDescriptors();
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i] != null && descriptors[i].contextId === contextId) {
                return descriptors[i];
            }
        }

        return null;
    }

    getContextComponent(contextId) {
        let contentHost = this.getContentHost();
        if (contentHost == null || typeof contentHost.get !== "function") {
            return null;
        }
        return contentHost.get(contextId);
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
