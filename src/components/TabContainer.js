import Container from "./Container";
import TabHeaderControlsHost from "./TabHeaderControlsHost";
import TabContainerUI from "./ui/TabContainerUI";
import Tab from "./Tab";
import TabSelectionModel from "./TabSelectionModel";
import {
    TABBED_PANE_DEFAULT_CLOSE_MODE,
    TABBED_PANE_CLOSE_MODE_CLOSABLE,
    normalizeTabbedPaneCloseMode
} from "./TabbedPaneCloseModes";

function isTabConfig(value = null) {
    if (value == null || typeof value !== "object" || Array.isArray(value) || value instanceof Tab) {
        return false;
    }

    let prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
}

function normalizeTabOptions(component = null, options = {}) {
    let baseOptions = isTabConfig(component) ? component : {};
    let overrideOptions = options != null && typeof options === "object" && !Array.isArray(options)
        ? options
        : {};
    return Object.assign({}, baseOptions, overrideOptions);
}

function resolveTabId(options = null) {
    if (options == null || typeof options !== "object") {
        return null;
    }

    let candidates = [options.tabId, options.contextId, options.id];
    for (let i = 0; i < candidates.length; i++) {
        if (typeof candidates[i] === "string" && candidates[i].length > 0) {
            return candidates[i];
        }
    }
    return null;
}

function resolveTabContextId(tab = null) {
    if (tab == null) {
        return null;
    }
    if (typeof tab.getContextId === "function") {
        let contextId = tab.getContextId();
        if (typeof contextId === "string" && contextId.length > 0) {
            return contextId;
        }
    }
    return typeof tab.getId === "function" && typeof tab.getId() === "string" && tab.getId().length > 0
        ? tab.getId()
        : null;
}

function getDescriptorTabId(descriptor = null) {
    return descriptor != null && typeof descriptor.contextId === "string" && descriptor.contextId.length > 0
        ? descriptor.contextId
        : null;
}

function isClosableTabDescriptor(descriptor = null) {
    return descriptor != null && descriptor.closable !== false && descriptor.disabled !== true;
}

function isReadOnlyTabDescriptor(descriptor = null) {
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

export default class TabContainer extends Container {

    constructor() {
        super();
        this.name = "TabContainer";
        this.selectedModel = new TabSelectionModel();
        this.modelHandler = null;
        this.tabHeaderControls = null;
        this.selectionRequestHandler = null;
        this.closeRequestHandler = null;
        this.moveToNewGroupRequestHandler = null;
        this.moveToNewGroupAvailabilityHandler = null;
        this.splitViewRequestHandler = null;
        this.splitViewAvailabilityHandler = null;
        this.moveToAdjacentGroupRequestHandler = null;
        this.moveToAdjacentGroupAvailabilityHandler = null;
        this.closeMode = TABBED_PANE_DEFAULT_CLOSE_MODE;
        this.init();
    }

    init() {
        this.modelHandler = new ModelHandler(this);
        this.tabHeaderControls = new TabHeaderControlsHost(this);
        this.setUI(TabContainerUI.createUi(this));
    }

    getTabHeaderControlsHost() {
        return this.tabHeaderControls;
    }

    setTabHeaderControls(tabId, components = []) {
        let host = this.getTabHeaderControlsHost();
        if (host == null || typeof host.set !== "function") {
            return false;
        }

        let updated = host.set(tabId, components);
        if (updated && this.getUI() != null) {
            this.transform(this);
        }
        return updated;
    }

    clearTabHeaderControls(tabId) {
        return this.setTabHeaderControls(tabId, []);
    }

    clearAllTabHeaderControls() {
        let host = this.getTabHeaderControlsHost();
        if (host == null || typeof host.clearAll !== "function") {
            return false;
        }

        let cleared = host.clearAll();
        if (cleared && this.getUI() != null) {
            this.transform(this);
        }
        return cleared;
    }

    getTabHeaderControls(tabId) {
        let host = this.getTabHeaderControlsHost();
        if (host == null || typeof host.get !== "function") {
            return [];
        }
        return host.get(tabId);
    }

    getActiveTabHeaderControls() {
        let host = this.getTabHeaderControlsHost();
        if (host == null || typeof host.getActive !== "function") {
            return [];
        }
        return host.getActive();
    }

    getAllTabHeaderControls() {
        let host = this.getTabHeaderControlsHost();
        if (host == null || typeof host.getAll !== "function") {
            return [];
        }
        return host.getAll();
    }

    getSelectedModel() {
        return this.selectedModel;
    }

    setSelectionRequestHandler(handler = null) {
        let normalized = typeof handler === "function" ? handler : null;
        if (this.selectionRequestHandler === normalized) {
            return false;
        }

        this.selectionRequestHandler = normalized;
        return true;
    }

    getSelectionRequestHandler() {
        return this.selectionRequestHandler;
    }

    setCloseRequestHandler(handler = null) {
        let normalized = typeof handler === "function" ? handler : null;
        if (this.closeRequestHandler === normalized) {
            return false;
        }

        this.closeRequestHandler = normalized;
        return true;
    }

    getCloseRequestHandler() {
        return this.closeRequestHandler;
    }

    setMoveToNewGroupRequestHandler(handler = null) {
        let normalized = typeof handler === "function" ? handler : null;
        if (this.moveToNewGroupRequestHandler === normalized) {
            return false;
        }

        this.moveToNewGroupRequestHandler = normalized;
        return true;
    }

    getMoveToNewGroupRequestHandler() {
        return this.moveToNewGroupRequestHandler;
    }

    setMoveToNewGroupAvailabilityHandler(handler = null) {
        let normalized = typeof handler === "function" ? handler : null;
        if (this.moveToNewGroupAvailabilityHandler === normalized) {
            return false;
        }

        this.moveToNewGroupAvailabilityHandler = normalized;
        return true;
    }

    getMoveToNewGroupAvailabilityHandler() {
        return this.moveToNewGroupAvailabilityHandler;
    }

    setSplitViewRequestHandler(handler = null) {
        let normalized = typeof handler === "function" ? handler : null;
        if (this.splitViewRequestHandler === normalized) {
            return false;
        }

        this.splitViewRequestHandler = normalized;
        return true;
    }

    getSplitViewRequestHandler() {
        return this.splitViewRequestHandler;
    }

    setSplitViewAvailabilityHandler(handler = null) {
        let normalized = typeof handler === "function" ? handler : null;
        if (this.splitViewAvailabilityHandler === normalized) {
            return false;
        }

        this.splitViewAvailabilityHandler = normalized;
        return true;
    }

    getSplitViewAvailabilityHandler() {
        return this.splitViewAvailabilityHandler;
    }

    setMoveToAdjacentGroupRequestHandler(handler = null) {
        let normalized = typeof handler === "function" ? handler : null;
        if (this.moveToAdjacentGroupRequestHandler === normalized) {
            return false;
        }

        this.moveToAdjacentGroupRequestHandler = normalized;
        return true;
    }

    getMoveToAdjacentGroupRequestHandler() {
        return this.moveToAdjacentGroupRequestHandler;
    }

    setMoveToAdjacentGroupAvailabilityHandler(handler = null) {
        let normalized = typeof handler === "function" ? handler : null;
        if (this.moveToAdjacentGroupAvailabilityHandler === normalized) {
            return false;
        }

        this.moveToAdjacentGroupAvailabilityHandler = normalized;
        return true;
    }

    getMoveToAdjacentGroupAvailabilityHandler() {
        return this.moveToAdjacentGroupAvailabilityHandler;
    }

    getCloseMode() {
        return this.closeMode;
    }

    setCloseMode(closeMode) {
        let normalized = normalizeTabbedPaneCloseMode(closeMode);
        if (this.closeMode === normalized) {
            return false;
        }

        this.closeMode = normalized;
        this.transformTabs();
        if (this.getUI() != null) {
            this.transform(this);
        }
        return true;
    }

    isCloseModeClosable() {
        return this.closeMode === TABBED_PANE_CLOSE_MODE_CLOSABLE;
    }

    getDisabledTabIds() {
        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.getDisabledIds !== "function") {
            return [];
        }
        return selectedModel.getDisabledIds();
    }

    addDisabledTabIds(tabIds) {
        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.addDisabledIds !== "function") {
            return false;
        }
        return selectedModel.addDisabledIds(tabIds);
    }

    removeDisabledTabIds(tabIds) {
        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.removeDisabledIds !== "function") {
            return false;
        }
        return selectedModel.removeDisabledIds(tabIds);
    }

    isTabDisabled(tabId) {
        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.isDisabled !== "function") {
            return false;
        }
        return selectedModel.isDisabled(tabId);
    }

    getTabs() {
        return this.getChildComponents().filter((component) => component instanceof Tab);
    }

    countTabs() {
        return this.getTabs().length;
    }

    getTab(index) {
        let tabs = this.getTabs();
        if (!Number.isInteger(index) || index < 0 || index >= tabs.length) {
            return null;
        }
        return tabs[index];
    }

    getTabContextId(tab) {
        return resolveTabContextId(tab);
    }

    getTabById(tabId) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return null;
        }

        let tabs = this.getTabs();
        for (let i = 0; i < tabs.length; i++) {
            if (this.getTabContextId(tabs[i]) === tabId) {
                return tabs[i];
            }
        }
        return null;
    }

    isTabClosable(tabOrId) {
        if (!this.isCloseModeClosable()) {
            return false;
        }

        let tab = tabOrId instanceof Tab
            ? tabOrId
            : this.getTabById(tabOrId);
        return tab != null && (typeof tab.isClosable !== "function" || tab.isClosable());
    }

    hasTab(tabId) {
        return this.getTabIndexById(tabId) !== -1;
    }

    getTabIndexById(tabId) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return -1;
        }

        let tabs = this.getTabs();
        return tabs.findIndex((tab) => this.getTabContextId(tab) === tabId);
    }

    getSelectedTabIndex() {
        return this.getTabIndexById(this.getSelectedTabId());
    }

    getSelectedTabId() {
        let selectedModel = this.getSelectedModel();
        let tabId = selectedModel != null && typeof selectedModel.getSelectedId === "function"
            ? selectedModel.getSelectedId()
            : null;
        return this.hasTab(tabId) ? tabId : null;
    }

    createTab(component, options = {}) {
        let isExistingTab = component instanceof Tab;
        let tab = isExistingTab ? component : new Tab();
        let tabId = isExistingTab
            ? this.getTabContextId(tab) || resolveTabId(options)
            : resolveTabId(options) || this.getTabContextId(tab);
        if (tabId != null && typeof tab.setContextId === "function") {
            tab.setContextId(tabId);
        }
        return tab;
    }

    addTab(component, options = {}) {
        let tabOptions = normalizeTabOptions(component, options);
        let tab = this.createTab(component, tabOptions);
        let tabId = this.getTabContextId(tab);

        if (tabId != null) {
            let existingIndex = this.getTabIndexById(tabId);
            if (existingIndex !== -1) {
                let existingTab = this.getTab(existingIndex);
                this._applyTabOptions(existingTab, tabOptions, existingIndex + 1);
                if (tabOptions.select !== false) {
                    this._selectTabAtIndex(existingIndex);
                } else {
                    this.syncSelectionAfterMutation();
                }

                return {
                    index: existingIndex,
                    tabId: tabId,
                    tab: existingTab
                };
            }
        }

        this._applyTabOptions(tab, tabOptions, this.countTabs() + 1);

        if (tab.getParent() !== this) {
            this.add(tab);
        }

        let index = this.getTabIndexById(this.getTabContextId(tab));
        if (tabOptions.select !== false) {
            this._selectTabAtIndex(index);
        } else {
            this.syncSelectionAfterMutation();
        }

        return {
            index: index,
            tabId: this.getTabContextId(tab),
            tab: tab
        };
    }

    insertTab(index, component, options = {}) {
        let targetIndex = this.normalizeTabIndex(index, true);
        if (targetIndex === -1) {
            return {
                index: -1,
                tabId: null,
                tab: null
            };
        }

        let insertOptions = Object.assign({}, options);
        if (!Object.prototype.hasOwnProperty.call(insertOptions, "select")) {
            insertOptions.select = false;
        }

        let result = this.addTab(component, insertOptions);
        if (result.index === -1) {
            return result;
        }

        if (result.index !== targetIndex) {
            this._moveTabToIndex(result.index, targetIndex);
            result.index = targetIndex;
        }

        if (insertOptions.select === true) {
            this._selectTabAtIndex(targetIndex);
        }

        return result;
    }

    removeTabById(tabId) {
        let index = this.getTabIndexById(tabId);
        if (index === -1) {
            return null;
        }
        return this._removeTabAtIndex(index);
    }

    requestCloseTabById(tabId) {
        if (this.getTabIndexById(tabId) === -1 || !this.isTabClosable(tabId)) {
            return false;
        }

        if (this.closeRequestHandler != null) {
            return this.closeRequestHandler(tabId) === true;
        }

        return this.removeTabById(tabId) != null;
    }

    requestCloseTabsByIds(tabIds = []) {
        let ids = Array.isArray(tabIds) ? tabIds : [tabIds];
        let closedCount = 0;
        let visited = new Set();

        for (let i = 0; i < ids.length; i++) {
            let tabId = typeof ids[i] === "string" && ids[i].length > 0
                ? ids[i]
                : getDescriptorTabId(ids[i]);
            if (tabId == null || visited.has(tabId)) {
                continue;
            }
            visited.add(tabId);

            if (this.requestCloseTabById(tabId)) {
                closedCount++;
            }
        }

        return closedCount;
    }

    requestCloseOtherTabs(tabId) {
        if (this.getTabIndexById(tabId) === -1) {
            return 0;
        }

        return this.requestCloseTabsByIds(
            this.getTabDescriptors()
                .filter((descriptor) => getDescriptorTabId(descriptor) !== tabId)
                .filter(isClosableTabDescriptor)
                .map(getDescriptorTabId)
        );
    }

    requestCloseAllTabs() {
        return this.requestCloseTabsByIds(
            this.getTabDescriptors()
                .filter(isClosableTabDescriptor)
                .map(getDescriptorTabId)
        );
    }

    requestCloseGroupTabs() {
        return this.requestCloseAllTabs();
    }

    requestCloseUnmodifiedTabs() {
        return this.requestCloseTabsByIds(
            this.getTabDescriptors()
                .filter(isClosableTabDescriptor)
                .filter((descriptor) => descriptor.dirty !== true)
                .map(getDescriptorTabId)
        );
    }

    requestCloseTabsLeftOf(tabId) {
        return this.requestCloseTabsAround(tabId, "left");
    }

    requestCloseTabsRightOf(tabId) {
        return this.requestCloseTabsAround(tabId, "right");
    }

    requestCloseReadOnlyTabs() {
        return this.requestCloseTabsByIds(
            this.getTabDescriptors()
                .filter(isClosableTabDescriptor)
                .filter(isReadOnlyTabDescriptor)
                .map(getDescriptorTabId)
        );
    }

    requestCloseTabsAround(tabId, direction) {
        let index = this.getTabIndexById(tabId);
        if (index === -1) {
            return 0;
        }

        let descriptors = this.getTabDescriptors();
        let slice = direction === "right"
            ? descriptors.slice(index + 1)
            : descriptors.slice(0, index);

        return this.requestCloseTabsByIds(
            slice
                .filter(isClosableTabDescriptor)
                .map(getDescriptorTabId)
        );
    }

    canMoveTabToNewGroup(tabId, options = {}) {
        if (this.getTabIndexById(tabId) === -1 || this.isTabDisabled(tabId)) {
            return false;
        }
        if (this.moveToNewGroupAvailabilityHandler != null) {
            return this.moveToNewGroupAvailabilityHandler(tabId, options) === true;
        }
        return this.moveToNewGroupRequestHandler != null;
    }

    requestMoveTabToNewGroup(tabId, options = {}) {
        if (!this.canMoveTabToNewGroup(tabId, options) || this.moveToNewGroupRequestHandler == null) {
            return false;
        }
        return this.moveToNewGroupRequestHandler(tabId, options) === true;
    }

    canSplitTabView(tabId, options = {}) {
        if (this.getTabIndexById(tabId) === -1 || this.isTabDisabled(tabId)) {
            return false;
        }
        if (this.splitViewAvailabilityHandler != null) {
            return this.splitViewAvailabilityHandler(tabId, options) === true;
        }
        return this.splitViewRequestHandler != null;
    }

    requestSplitTabView(tabId, options = {}) {
        if (!this.canSplitTabView(tabId, options) || this.splitViewRequestHandler == null) {
            return false;
        }
        return this.splitViewRequestHandler(tabId, options) === true;
    }

    canMoveTabToAdjacentGroup(tabId, options = {}) {
        if (this.getTabIndexById(tabId) === -1 || this.isTabDisabled(tabId)) {
            return false;
        }
        if (this.moveToAdjacentGroupAvailabilityHandler != null) {
            return this.moveToAdjacentGroupAvailabilityHandler(tabId, options) === true;
        }
        return this.moveToAdjacentGroupRequestHandler != null;
    }

    requestMoveTabToAdjacentGroup(tabId, options = {}) {
        if (!this.canMoveTabToAdjacentGroup(tabId, options) || this.moveToAdjacentGroupRequestHandler == null) {
            return false;
        }
        return this.moveToAdjacentGroupRequestHandler(tabId, options) === true;
    }

    selectTabById(tabId) {
        let index = this.getTabIndexById(tabId);
        if (index === -1) {
            return false;
        }
        return this._selectTabAtIndex(index);
    }

    requestSelectTabById(tabId) {
        if (this.getTabIndexById(tabId) === -1 || this.isTabDisabled(tabId)) {
            return false;
        }

        if (this.selectionRequestHandler != null) {
            return this.selectionRequestHandler(tabId) === true;
        }

        return this.getSelectedTabId() === tabId || this.selectTabById(tabId);
    }

    moveTabById(sourceTabId, targetTabId, position = "before") {
        let sourceIndex = this.getTabIndexById(sourceTabId);
        let targetIndex = this.getTabIndexById(targetTabId);
        if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) {
            return false;
        }

        let normalizedPosition = position === "after" ? "after" : "before";
        let destinationIndex = normalizedPosition === "after" ? targetIndex + 1 : targetIndex;
        if (sourceIndex < destinationIndex) {
            destinationIndex -= 1;
        }

        return this._moveTabToIndex(sourceIndex, destinationIndex);
    }

    moveTabToIndex(tabId, index) {
        let sourceIndex = this.getTabIndexById(tabId);
        if (sourceIndex === -1 || !Number.isInteger(index)) {
            return false;
        }

        let normalizedIndex = this.normalizeTabIndex(index, false);
        if (normalizedIndex !== index) {
            return false;
        }

        return this._moveTabToIndex(sourceIndex, normalizedIndex);
    }

    updateTabById(tabId, patch) {
        let tab = this.getTabById(tabId);
        if (tab == null) {
            return false;
        }
        return this._applyTabPatch(tab, patch);
    }

    getTabDescriptors(options = {}) {
        let effectiveClosable = options == null ||
            typeof options !== "object" ||
            options.effectiveClosable !== false;
        let selectedTabId = this.getSelectedTabId();
        let tabs = this.getTabs();

        return tabs.map((tab) => {
            let contextId = this.getTabContextId(tab);
            let tabClosable = typeof tab.isClosable === "function" ? tab.isClosable() : true;
            let descriptor = {
                contextId: contextId,
                label: tab.getLabel(),
                icon: tab.getIcon(),
                active: contextId === selectedTabId,
                disabled: this.isTabDisabled(contextId),
                closable: effectiveClosable ? this.isTabClosable(tab) : tabClosable,
                dirty: typeof tab.isDirty === "function" ? tab.isDirty() : false,
                tooltip: typeof tab.getTooltipText === "function" ? tab.getTooltipText() : null,
                contextData: typeof tab.getContextData === "function" ? tab.getContextData() : {}
            };
            if (descriptor.contextData.readOnly === true) {
                descriptor.readOnly = true;
            }
            return descriptor;
        });
    }

    transformTabs() {
        let tabs = this.getTabs();
        for (let i = 0; i < tabs.length; i++) {
            if (tabs[i] != null && typeof tabs[i].transform === "function") {
                tabs[i].transform(this);
            }
        }
    }

    _removeTabAtIndex(index) {
        let tab = this.getTab(index);
        if (tab == null) {
            return null;
        }

        let tabId = this.getTabContextId(tab);
        this.clearTabHeaderControls(tabId);
        let previousSelectedId = this.getSelectedTabId();
        if (tab.getParent() === this) {
            this.removeComponent(tab);
        }

        this.syncSelectionAfterRemoval(index, tabId, previousSelectedId);
        return tab;
    }

    _selectTabAtIndex(index) {
        let normalizedIndex = this.normalizeTabIndex(index, false);
        if (normalizedIndex !== index) {
            return false;
        }

        let tab = this.getTab(normalizedIndex);
        let tabId = this.getTabContextId(tab);
        if (tab == null || tabId == null || this.isTabDisabled(tabId)) {
            return false;
        }

        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.setSelectedId !== "function") {
            return false;
        }

        return selectedModel.setSelectedId(tabId);
    }

    _moveTabToIndex(fromIndex, toIndex) {
        let normalizedFrom = this.normalizeTabIndex(fromIndex, false);
        let normalizedTo = this.normalizeTabIndex(toIndex, false);
        if (normalizedFrom !== fromIndex || normalizedTo !== toIndex) {
            return false;
        }
        if (normalizedFrom === normalizedTo) {
            return true;
        }

        let tabs = this.getTabs();
        let selectedTabId = this.getSelectedTabId();
        let moved = tabs[normalizedFrom];
        if (!this.moveChildToRoleIndex(moved, "tabs", normalizedTo)) {
            return false;
        }

        this.restoreSelectionByTabId(selectedTabId);
        this.transform(this);
        return true;
    }

    _applyTabPatch(tab, patch) {
        if (!(tab instanceof Tab) || patch == null || typeof patch !== "object") {
            return false;
        }

        if (Object.prototype.hasOwnProperty.call(patch, "title")) {
            if (typeof patch.title !== "string") {
                return false;
            }
            tab.setLabel(patch.title);
        }
        if (Object.prototype.hasOwnProperty.call(patch, "icon")) {
            tab.setIcon(patch.icon);
        }
        if (Object.prototype.hasOwnProperty.call(patch, "closable") && typeof tab.setClosable === "function") {
            tab.setClosable(patch.closable !== false);
        }
        if (Object.prototype.hasOwnProperty.call(patch, "enabled")) {
            tab.setEnable(patch.enabled !== false);
        }
        if (Object.prototype.hasOwnProperty.call(patch, "tooltip") && typeof tab.setTooltipText === "function") {
            tab.setTooltipText(patch.tooltip);
        }
        if (Object.prototype.hasOwnProperty.call(patch, "dirty") && typeof tab.setDirty === "function") {
            tab.setDirty(patch.dirty === true);
        }

        if (Object.prototype.hasOwnProperty.call(patch, "contextData")) {
            if (typeof tab.updateContextData === "function" && patch.contextData != null && typeof patch.contextData === "object") {
                tab.updateContextData(patch.contextData);
            } else if (typeof tab.setContextData === "function") {
                tab.setContextData(patch.contextData);
            } else {
                tab.contextData = patch.contextData;
            }
        }

        this.transform(this);
        return true;
    }

    _applyTabOptions(tab, options = {}, fallbackNumber) {
        let fallbackTitle = "Tab " + fallbackNumber;
        let hasTitle = Object.prototype.hasOwnProperty.call(options, "title");
        let title = hasTitle ? options.title : tab.getLabel();
        if (typeof title !== "string" || title.length < 1) {
            title = fallbackTitle;
        }
        tab.setLabel(title);

        if (Object.prototype.hasOwnProperty.call(options, "icon")) {
            tab.setIcon(options.icon);
        } else if (typeof tab.getIcon() === "undefined") {
            tab.setIcon(null);
        }

        if (Object.prototype.hasOwnProperty.call(options, "closable") && typeof tab.setClosable === "function") {
            tab.setClosable(options.closable !== false);
        }

        if (Object.prototype.hasOwnProperty.call(options, "dirty") && typeof tab.setDirty === "function") {
            tab.setDirty(options.dirty === true);
        }

        if (Object.prototype.hasOwnProperty.call(options, "enabled")) {
            tab.setEnable(options.enabled !== false);
        }

        if (Object.prototype.hasOwnProperty.call(options, "tooltip") && typeof tab.setTooltipText === "function") {
            tab.setTooltipText(options.tooltip);
        } else if (typeof tab.getTooltipText === "function" && typeof tab.getTooltipText() === "undefined") {
            tab.setTooltipText(title);
        }

        if (Object.prototype.hasOwnProperty.call(options, "contextData")) {
            if (typeof tab.setContextData === "function") {
                tab.setContextData(options.contextData);
            } else {
                tab.contextData = options.contextData;
            }
        }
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

    restoreSelectionByTabId(tabId) {
        if (typeof tabId === "string" && tabId.length > 0) {
            if (this.selectTabById(tabId)) {
                return;
            }
        }

        this.syncSelectionAfterMutation();
    }

    syncSelectionAfterMutation() {
        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.setSelectedId !== "function") {
            return;
        }

        if (this.getSelectedTabId() != null) {
            return;
        }

        let count = this.countTabs();
        if (count === 0) {
            selectedModel.clearSelection();
            return;
        }

        let firstTab = this.getTab(0);
        selectedModel.setSelectedId(firstTab != null ? this.getTabContextId(firstTab) : null);
    }

    syncSelectionAfterRemoval(removedIndex, removedTabId, previousSelectedId) {
        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.setSelectedId !== "function") {
            return;
        }

        let count = this.countTabs();
        if (count === 0) {
            selectedModel.clearSelection();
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
        this._selectTabAtIndex(nextIndex);
    }

}

class ModelHandler {

    constructor(component) {
        this.component = component;
        this.component.addPropertyChangeListener(this);

        let selectedModel = this.component.getSelectedModel();
        if (selectedModel != null && typeof selectedModel.addStateChangedListener === "function") {
            selectedModel.addStateChangedListener(this);
        }
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'ROLE_TEMPLATE_CHANGED') {
            // ComponentUI validates and projects the replacement template.
            return;
        }

        if (name === this.component.contextSupport.COMPONENT_ADDED) {
            let tab = propertyEvent.getNewValue();
            if (tab instanceof Tab) {
                tab.addActionListener(this);
                tab.setActionCommand(this.component.getTabContextId(tab));
            }
        } else if (name === this.component.contextSupport.COMPONENT_REMOVED) {
            let tab = propertyEvent.getNewValue();
            if (tab instanceof Tab) {
                tab.removeActionListener(this);
            }
        }

        if (this.component.getUI() != null) {
            this.component.transform(this.component);
        }
    }

    stateChanged() {
        if (this.component.getUI() != null) {
            this.component.transform(this.component);
        }
    }

    actionPerformed(event) {
        if (event == null || typeof event.getActionCommand !== "function") {
            return;
        }

        let tabId = event.getActionCommand();
        if (typeof tabId !== "string" || tabId.length < 1) {
            return;
        }

        this.component.requestCloseTabById(tabId);
    }

}
