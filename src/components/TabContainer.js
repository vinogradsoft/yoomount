import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import TabContainerUI from "./ui/TabContainerUI";
import Tab from "./Tab";
import TabContainerDnDBehavior from "../dnd/TabContainerDnDBehavior";

export default class TabContainer extends Container {

    constructor() {
        super();
        this.selectedModel = null;
        this.modelHandler = null;
        this.tabDnDBehavior = null;
        this.init();
    }

    init() {
        this.modelHandler = new ModelHandler(this);
        this.tabDnDBehavior = new TabContainerDnDBehavior(this);
        this.setUI(TabContainerUI.createUi(this));
    }

    getTabDnDBehavior() {
        return this.tabDnDBehavior;
    }

    setSelectedModel(selectedModel) {
        let normalized = typeof selectedModel === "undefined" ? null : selectedModel;
        let oldValue = this.selectedModel;
        if (oldValue === normalized) {
            return false;
        }
        this.selectedModel = normalized;
        let event = new PropertyEvent(this, this.contextSupport.SELECTED_MODEL_CHANGED, oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getSelectedModel() {
        return this.selectedModel;
    }

    getSelected() {
        if (this.selectedModel == null || typeof this.selectedModel.getSelectedIndex !== "function") {
            return -1;
        }
        return this.selectedModel.getSelectedIndex();
    }

    getDisabled() {
        if (this.selectedModel == null || typeof this.selectedModel.getDisabledIndexes !== "function") {
            return [];
        }
        return this.selectedModel.getDisabledIndexes();
    }

    addDisabledIndexes(idx) {
        if (this.selectedModel == null || typeof this.selectedModel.addDisabledIndexes !== "function") {
            return false;
        }
        this.selectedModel.addDisabledIndexes(idx);
        return true;
    }

    removeDisabledIndexes(idx) {
        if (this.selectedModel == null || typeof this.selectedModel.removeDisabledIndexes !== "function") {
            return false;
        }
        this.selectedModel.removeDisabledIndexes(idx);
        return true;
    }

    isSelected(idx) {
        if (this.selectedModel == null || typeof this.selectedModel.isSelected !== "function") {
            return false;
        }
        return this.selectedModel.isSelected(idx);
    }

    isDisabled(idx) {
        if (this.selectedModel == null || typeof this.selectedModel.isDisabled !== "function") {
            return false;
        }
        return this.selectedModel.isDisabled(idx);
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

    getTabIndexOfTitle(title) {
        if (typeof title !== "string") {
            return -1;
        }
        let tabs = this.getTabs();
        return tabs.findIndex((tab) => tab.getLabel() === title);
    }

    getSelectedTabIndex() {
        let index = this.getSelected();
        if (!Number.isInteger(index) || index < 0 || index >= this.countTabs()) {
            return -1;
        }
        return index;
    }

    getSelectedTabId() {
        let tab = this.getTab(this.getSelectedTabIndex());
        return tab != null ? tab.getId() : null;
    }

    syncTabSelectionState() {
        let selectedIndex = this.getSelectedTabIndex();
        let tabs = this.getTabs();

        for (let i = 0; i < tabs.length; i++) {
            let tab = tabs[i];
            if (tab == null || typeof tab.setSelected !== "function") {
                continue;
            }
            tab.setSelected(selectedIndex === i);
        }
    }

    isSelectedByItemId(itemId) {
        if (typeof itemId !== "string" || itemId.length < 1) {
            return false;
        }
        let selectedId = this.getSelectedTabId();
        if (selectedId == null) {
            return false;
        }
        return selectedId === itemId;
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
        this.applyTabOptions(tab, options, this.countTabs() + 1);

        if (tab.getParent() !== this) {
            this.add(tab);
        }

        let index = this.getTabIndexById(tab.getId());
        if (options.select !== false) {
            this.selectTab(index);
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
        if (selectedModel == null || typeof selectedModel.setSelectedIndex !== "function") {
            return false;
        }

        if (typeof selectedModel.isDisabled === "function") {
            if (selectedModel.isDisabled(normalizedIndex) || selectedModel.isDisabled(tab.getId())) {
                return false;
            }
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

        return this.moveTab(sourceIndex, destinationIndex);
    }

    setTabTitle(index, title) {
        if (typeof title !== "string") {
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

    setTabTooltip(index, tooltip) {
        let tab = this.getTab(index);
        if (tab == null || typeof tab.setTooltipText !== "function") {
            return false;
        }
        tab.setTooltipText(tooltip);
        return true;
    }

    getTabTooltip(index) {
        let tab = this.getTab(index);
        if (tab == null || typeof tab.getTooltipText !== "function") {
            return null;
        }
        return tab.getTooltipText();
    }

    setTabClosable(index, closable) {
        let tab = this.getTab(index);
        if (tab == null || typeof tab.setClosable !== "function") {
            return false;
        }
        tab.setClosable(closable !== false);
        return true;
    }

    isTabClosable(index) {
        let tab = this.getTab(index);
        if (tab == null || typeof tab.isClosable !== "function") {
            return false;
        }
        return tab.isClosable();
    }

    setTabDirty(index, dirty) {
        let tab = this.getTab(index);
        if (tab == null || typeof tab.setDirty !== "function") {
            return false;
        }
        tab.setDirty(dirty === true);
        return true;
    }

    isTabDirty(index) {
        let tab = this.getTab(index);
        if (tab == null || typeof tab.isDirty !== "function") {
            return false;
        }
        return tab.isDirty();
    }

    updateTab(index, patch) {
        let tab = this.getTab(index);
        if (tab == null || patch == null || typeof patch !== "object") {
            return false;
        }

        if (Object.prototype.hasOwnProperty.call(patch, "title")) {
            if (!this.setTabTitle(index, patch.title)) {
                return false;
            }
        }
        if (Object.prototype.hasOwnProperty.call(patch, "icon")) {
            this.setTabIcon(index, patch.icon);
        }
        if (Object.prototype.hasOwnProperty.call(patch, "closable")) {
            this.setTabClosable(index, patch.closable);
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

    updateTabById(tabId, patch) {
        let index = this.getTabIndexById(tabId);
        if (index === -1) {
            return false;
        }
        return this.updateTab(index, patch);
    }

    getTabDescriptors() {
        let selectedTabId = this.getSelectedTabId();
        let selectedModel = this.getSelectedModel();
        let tabs = this.getTabs();

        return tabs.map((tab) => {
            let contextId = tab.getId();
            let disabled = selectedModel != null && typeof selectedModel.isDisabled === "function"
                ? selectedModel.isDisabled(contextId)
                : false;
            return {
                contextId: contextId,
                label: tab.getLabel(),
                icon: tab.getIcon(),
                active: contextId === selectedTabId,
                disabled: disabled,
                closable: typeof tab.isClosable === "function" ? tab.isClosable() : true,
                dirty: typeof tab.isDirty === "function" ? tab.isDirty() : false,
                tooltip: typeof tab.getTooltipText === "function" ? tab.getTooltipText() : null,
                contextData: typeof tab.getContextData === "function" ? tab.getContextData() : {}
            };
        });
    }

    applyTabOptions(tab, options = {}, fallbackNumber) {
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
        if (selectedModel == null) {
            return;
        }

        let index = this.getSelectedTabIndex();
        if (index !== -1) {
            return;
        }

        let count = this.countTabs();
        if (count === 0) {
            if (typeof selectedModel.clearSelection === "function") {
                selectedModel.clearSelection();
            } else if (typeof selectedModel.setSelectedIndex === "function") {
                selectedModel.setSelectedIndex(-1);
            }
            return;
        }

        if (typeof selectedModel.setSelectedIndex === "function") {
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
            if (typeof selectedModel.clearSelection === "function") {
                selectedModel.clearSelection();
            } else if (typeof selectedModel.setSelectedIndex === "function") {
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

class ModelHandler {

    constructor(component) {
        this.component = component;
        this.component.addPropertyChangeListener(this);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();

        if (name === "SELECTED_MODEL_CHANGED") {
            let oldModel = propertyEvent.getOldValue();
            if (oldModel != null && typeof oldModel.removeStateChangedListener === "function") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            if (newModel != null && typeof newModel.addStateChangedListener === "function") {
                newModel.addStateChangedListener(this);
            }
        } else if (name === this.component.contextSupport.COMPONENT_ADDED) {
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

        this.component.syncTabSelectionState();
        this.component.transform(this.component);
    }

    stateChanged() {
        this.component.syncTabSelectionState();
        this.component.transform(this.component);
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
