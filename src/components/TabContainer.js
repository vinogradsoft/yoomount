import Container from "./Container";
import SlotSchema from "./SlotSchema";
import TabHeaderControlsHost from "./TabHeaderControlsHost";
import TabContainerUI from "./ui/TabContainerUI";
import Tab from "./Tab";
import TabContainerDnDBehavior from "../dnd/TabContainerDnDBehavior";
import TabSelectionModel from "./TabSelectionModel";

export default class TabContainer extends Container {

    constructor() {
        super();
        this.selectedModel = new TabSelectionModel();
        this.modelHandler = null;
        this.tabDnDBehavior = null;
        this.tabHeaderControls = null;
        this.init();
    }

    createSlotSchema() {
        return new SlotSchema({defaultSlotName: "tabs"})
            .register("tabs", (component) => component.getSpaceSelector(), ["default"])
            .register("tabHeaderControls", '[data-ym-role="tabs-header-controls"]');
    }

    init() {
        this.modelHandler = new ModelHandler(this);
        this.tabDnDBehavior = new TabContainerDnDBehavior(this);
        this.tabHeaderControls = new TabHeaderControlsHost(this);
        this.setUI(TabContainerUI.createUi(this));
    }

    getTabDnDBehavior() {
        return this.tabDnDBehavior;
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
        return this.components.filter((component) => component instanceof Tab);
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

    getTabById(tabId) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return null;
        }

        let tabs = this.getTabs();
        for (let i = 0; i < tabs.length; i++) {
            if (tabs[i].getId() === tabId) {
                return tabs[i];
            }
        }
        return null;
    }

    hasTab(tabId) {
        return this.getTabIndexById(tabId) !== -1;
    }

    getTabIndexById(tabId) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return -1;
        }

        let tabs = this.getTabs();
        return tabs.findIndex((tab) => tab.getId() === tabId);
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

    createTab(component) {
        return component instanceof Tab ? component : new Tab();
    }

    installTabDnDBehavior(tab) {
        if (!(tab instanceof Tab)) {
            return false;
        }

        let tabId = tab.getId();
        if (typeof tabId !== "string" || tabId.length < 1) {
            return false;
        }

        let behavior = this.getTabDnDBehavior();
        if (behavior == null || typeof behavior.createTabBehavior !== "function") {
            return false;
        }

        tab.setDnDBehavior(behavior.createTabBehavior(tabId));
        return true;
    }

    refreshTabDnDBindings(tab) {
        if (!(tab instanceof Tab) || !tab.isDocumentInserted()) {
            return false;
        }

        let ui = tab.getUI();
        if (ui == null || typeof ui.detachDnD !== "function" || typeof ui.attachDnD !== "function") {
            return false;
        }

        ui.detachDnD(tab);
        ui.attachDnD(tab);
        return true;
    }

    addTab(component, options = {}) {
        let tab = this.createTab(component);
        this.installTabDnDBehavior(tab);
        this._applyTabOptions(tab, options, this.countTabs() + 1);

        if (tab.getParent() !== this) {
            this.add(tab);
        }

        let index = this.getTabIndexById(tab.getId());
        if (options.select !== false) {
            this._selectTabAtIndex(index);
        } else {
            this.syncSelectionAfterMutation();
        }

        return {
            index: index,
            tabId: tab.getId(),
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

    selectTabById(tabId) {
        let index = this.getTabIndexById(tabId);
        if (index === -1) {
            return false;
        }
        return this._selectTabAtIndex(index);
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

    updateTabById(tabId, patch) {
        let tab = this.getTabById(tabId);
        if (tab == null) {
            return false;
        }
        return this._applyTabPatch(tab, patch);
    }

    getTabDescriptors() {
        let selectedTabId = this.getSelectedTabId();
        let tabs = this.getTabs();

        return tabs.map((tab) => {
            let contextId = tab.getId();
            return {
                contextId: contextId,
                label: tab.getLabel(),
                icon: tab.getIcon(),
                active: contextId === selectedTabId,
                disabled: this.isTabDisabled(contextId),
                closable: typeof tab.isClosable === "function" ? tab.isClosable() : true,
                dirty: typeof tab.isDirty === "function" ? tab.isDirty() : false,
                tooltip: typeof tab.getTooltipText === "function" ? tab.getTooltipText() : null,
                contextData: typeof tab.getContextData === "function" ? tab.getContextData() : {}
            };
        });
    }

    _removeTabAtIndex(index) {
        let tab = this.getTab(index);
        if (tab == null) {
            return null;
        }

        this.clearTabHeaderControls(tab.getId());
        let previousSelectedId = this.getSelectedTabId();
        if (tab.getParent() === this) {
            this.removeComponent(tab);
        }

        let tabDnDBehavior = this.getTabDnDBehavior();
        if (tabDnDBehavior != null && typeof tabDnDBehavior.clearTab === "function") {
            tabDnDBehavior.clearTab(tab.getId());
        }
        if (typeof tab.setDnDBehavior === "function") {
            tab.setDnDBehavior(null);
        }

        this.syncSelectionAfterRemoval(index, tab.getId(), previousSelectedId);
        return tab;
    }

    _selectTabAtIndex(index) {
        let normalizedIndex = this.normalizeTabIndex(index, false);
        if (normalizedIndex !== index) {
            return false;
        }

        let tab = this.getTab(normalizedIndex);
        if (tab == null || this.isTabDisabled(tab.getId())) {
            return false;
        }

        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.setSelectedId !== "function") {
            return false;
        }

        return selectedModel.setSelectedId(tab.getId());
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
        let moved = tabs.splice(normalizedFrom, 1)[0];
        tabs.splice(normalizedTo, 0, moved);

        let nonTabs = this.components.filter((component) => !(component instanceof Tab));
        this.components = tabs.concat(nonTabs);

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

        let tabDnDBehavior = this.getTabDnDBehavior();
        if (Object.prototype.hasOwnProperty.call(patch, "dndSourceSpec")
            && tabDnDBehavior != null
            && typeof tabDnDBehavior.setTabSourceSpec === "function") {
            tabDnDBehavior.setTabSourceSpec(tab.getId(), patch.dndSourceSpec);
        }
        if (Object.prototype.hasOwnProperty.call(patch, "dndTargetSpec")
            && tabDnDBehavior != null
            && typeof tabDnDBehavior.setTabTargetSpec === "function") {
            tabDnDBehavior.setTabTargetSpec(tab.getId(), patch.dndTargetSpec);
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

        this.refreshTabDnDBindings(tab);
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

        let tabDnDBehavior = this.getTabDnDBehavior();
        if (tabDnDBehavior != null) {
            if (Object.prototype.hasOwnProperty.call(options, "dndSourceSpec")
                && typeof tabDnDBehavior.setTabSourceSpec === "function") {
                tabDnDBehavior.setTabSourceSpec(tab.getId(), options.dndSourceSpec);
            }
            if (Object.prototype.hasOwnProperty.call(options, "dndTargetSpec")
                && typeof tabDnDBehavior.setTabTargetSpec === "function") {
                tabDnDBehavior.setTabTargetSpec(tab.getId(), options.dndTargetSpec);
            }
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
        selectedModel.setSelectedId(firstTab != null ? firstTab.getId() : null);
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

        if (name === this.component.contextSupport.COMPONENT_ADDED) {
            let tab = propertyEvent.getNewValue();
            if (tab instanceof Tab) {
                tab.addActionListener(this);
                tab.setActionCommand(tab.getId());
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

        this.component.removeTabById(tabId);
    }

}
