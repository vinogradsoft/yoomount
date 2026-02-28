import Container from "./Container";
import TabbedPaneUI from "./ui/TabbedPaneUI";
import PropertyEvent from "./event/PropertyEvent";
import Tab from "./Tab";
import WorkspaceRuntime from "./WorkspaceRuntime";
import EditorHostRuntime from "./EditorHostRuntime";
import SnapshotHistoryRuntime from "./SnapshotHistoryRuntime";
import TabbedPaneWorkspaceAdapter from "./TabbedPaneWorkspaceAdapter";
import TabbedPaneWorkspaceBridge from "./TabbedPaneWorkspaceBridge";
import SlotSchema from "./SlotSchema";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "../dnd/DnDConstants";
import {WORKSPACE_OPEN_CONTEXT} from "./WorkspaceIntentNames";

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
        this.workspaceRuntime = new WorkspaceRuntime();
        this.editorHostRuntime = new EditorHostRuntime(this);
        this.snapshotHistoryRuntime = new SnapshotHistoryRuntime();
        this.workspaceAdapter = new TabbedPaneWorkspaceAdapter(this, this.workspaceRuntime, this.editorHostRuntime);
        this.workspaceBridge = new TabbedPaneWorkspaceBridge(this);
        this.slotSchema = this.createSlotSchema();
        this.init();
    }

    init() {
        this.stateSubscribe = false;
        this.stateAccept = false;
        this.setUI(TabbedPaneUI.createUi(this));
    }

    createSlotSchema() {
        return new SlotSchema({defaultSlotName: 'editor'})
            .register('tab', (component) => component.getSelectorOfTabSpace())
            .register('editor', (component) => component.getSelectorOfEditorSpace(), ['default'])
            .register('tabList', (component) => component.getSelectorOfTabListSpace());
    }

    getSlotSchema() {
        return this.slotSchema;
    }

    getSlotSelector(slotName) {
        let slot = this.resolveSlot(slotName);
        return slot.selector;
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

    applySlotOverrides(slots) {
        if (slots == null || typeof slots !== 'object') {
            return;
        }

        let entries = Object.entries(slots);
        let max = entries.length;
        for (let i = 0; i < max; i++) {
            let entry = entries[i];
            this.setSlotSelector(entry[0], entry[1]);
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

    getAcceptMessageMap() {
        return this.workspaceBridge.getAcceptMessageMap();
    }

    openTab(event) {
        return this.workspaceBridge.openTab(event);
    }

    openContext(event) {
        return this.workspaceBridge.openContext(event);
    }

    selectContext(event) {
        return this.workspaceBridge.selectContext(event);
    }

    closeContext(event) {
        return this.workspaceBridge.closeContext(event);
    }

    closeActiveContext() {
        return this.workspaceBridge.closeActiveContext();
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
        return this.openWorkspaceContext({
            projectData: projectData,
            title: title,
            icon: icon,
            tooltip: tooltip
        });
    }

    openWorkspaceContext(input = {}) {
        return this.workspaceAdapter.openTab(input);
    }

    registerEditorView(view) {
        return this.workspaceAdapter.registerEditorView(view);
    }

    unregisterEditorView(viewId) {
        return this.workspaceAdapter.unregisterEditorView(viewId);
    }

    setActiveWorkspaceView(contextId, viewId) {
        return this.workspaceAdapter.setActiveWorkspaceView(contextId, viewId);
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

    setEditorManager(manager) {
        let oldValue = this.editorManager;
        this.editorManager = manager;
        this.editorHostRuntime.setManager(manager);
        let event = new PropertyEvent(this, 'EDITOR_MANAGER_CHANGED', oldValue, manager);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getEditorManager() {
        return this.editorManager;
    }

    setDataManager(manager) {
        let oldValue = this.dataManager;
        this.dataManager = manager;
        this.snapshotHistoryRuntime.setDataManager(manager);
        let event = new PropertyEvent(this, 'DATA_MANAGER_CHANGED', oldValue, manager);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getDataManager() {
        return this.dataManager;
    }

    getSnapshotHistoryRuntime() {
        return this.snapshotHistoryRuntime;
    }

    captureWorkspaceSnapshot(state, messageKey = null) {
        return this.snapshotHistoryRuntime.capture(state, messageKey);
    }

    getCurrentWorkspaceSnapshot() {
        return this.snapshotHistoryRuntime.getCurrentSnapshot();
    }

    canUndoWorkspaceSnapshot() {
        return this.snapshotHistoryRuntime.canUndo();
    }

    canRedoWorkspaceSnapshot() {
        return this.snapshotHistoryRuntime.canRedo();
    }

    undoWorkspaceSnapshot() {
        return this.snapshotHistoryRuntime.undo();
    }

    redoWorkspaceSnapshot() {
        return this.snapshotHistoryRuntime.redo();
    }

    addTo(space, component) {
        let slot = this.resolveSlot(space);
        this.attachComponent(component, slot.selector, slot.name);
    }

    resolveSlot(space) {
        return this.slotSchema.resolve(space, this, 'TabbedPane');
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
        let event = new PropertyEvent(this, 'SELECTOR_OF_EDITOR_SPACE_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setSelectorOfTabListSpace(selector) {
        let oldValue = this.selectorOfTabListSpace;
        this.selectorOfTabListSpace = selector;
        let event = new PropertyEvent(this, 'SELECTOR_OF_TAB_LIST_SPACE_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    buildFromEnvironment(environment) {
        let object = environment.getEnvironment();
        this.applySlotOverrides(object.slots);
        super.buildFromEnvironment(environment);
    }

    toConfig({legacy = false} = {}) {
        let env = super.toConfig({legacy: legacy});
        let slots = this.getSlotOverridesEnvironment();
        if (slots != null) {
            env.slots = slots;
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

    getSlotOverridesEnvironment() {
        let slots = {};

        if (typeof this.selectorOfTabSpace === 'string' && this.selectorOfTabSpace.length > 0) {
            slots.tab = this.selectorOfTabSpace;
        }
        if (typeof this.selectorOfEditorSpace === 'string' && this.selectorOfEditorSpace.length > 0) {
            slots.editor = this.selectorOfEditorSpace;
        }
        if (typeof this.selectorOfTabListSpace === 'string' && this.selectorOfTabListSpace.length > 0) {
            slots.tabList = this.selectorOfTabListSpace;
        }

        return Object.keys(slots).length > 0 ? slots : null;
    }

    getTabs() {
        return this.components.filter(comp => comp instanceof Tab);
    }

    removeTabOf(title) {
        let tabs = this.getTabs();
        if (tabs.length === 0) {
            return null;
        }
        let target = tabs.find(tab => tab.getLabel() === title);
        if (typeof target === "undefined") {
            return null;
        }
        return this.workspaceAdapter.closeTabByContextId(target.getID());
    }

    removeTab(id) {
        return this.closeWorkspaceContext(id);
    }

    removeActiveTab() {
        return this.closeActiveWorkspaceContext();
    }

    closeWorkspaceContext(contextId) {
        return this.workspaceAdapter.closeTabByContextId(contextId);
    }

    closeActiveWorkspaceContext() {
        return this.workspaceAdapter.closeActiveTab();
    }

    moveWorkspaceContextBefore(sourceContextId, targetContextId) {
        return this.workspaceAdapter.moveTabBefore(sourceContextId, targetContextId);
    }

    removeEditor(type) {
        if (this.components.length === 0) {
            return null;
        }
        let idx = this.components.findIndex(function (editor) {
            if (editor instanceof Tab) {
                return editor.getType() === type;
            }
            return false;
        });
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

    getSelectedTabIndex() {
        return this.workspaceAdapter.getSelectedTabIndex();
    }

    getTabIndexOf(contextId) {
        return this.workspaceAdapter.getTabIndexByContextId(contextId);
    }

    getSelectedTabContextId() {
        return this.workspaceAdapter.getSelectedContextId();
    }

    getDisabledTabIndexes() {
        return this.selectedModel.getDisabledIndexes();
    }

    setSelectedTab(index) {
        this.workspaceAdapter.setSelectedTabByIndex(index);
    }

    setSelectedTabByContextId(contextId) {
        return this.selectWorkspaceContext(contextId);
    }

    selectWorkspaceContext(contextId) {
        return this.workspaceAdapter.selectTabByContextId(contextId);
    }

    addDisabledTabIndexes(ids) {
        this.selectedModel.addDisabledIndexes(ids);
        this.workspaceAdapter.setContextsDisabled(ids, true);
    }

    removeDisabledTabIndexes(ids) {
        this.selectedModel.removeDisabledIndexes(ids);
        this.workspaceAdapter.setContextsDisabled(ids, false);
    }

    isSelectedTab() {
        return this.selectedModel.isSelected();
    }

    isDisabledTab(id) {
        return this.workspaceAdapter.isContextDisabled(id);
    }

    getWorkspaceRuntime() {
        return this.workspaceRuntime;
    }

    getEditorHostRuntime() {
        return this.editorHostRuntime;
    }

    getWorkspaceAdapter() {
        return this.workspaceAdapter;
    }

    getWorkspaceBridge() {
        return this.workspaceBridge;
    }

    getTabDescriptors() {
        return this.workspaceAdapter.toTabDescriptors();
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

    getDnDTargetSpec() {
        let tabbedPane = this;
        return {
            id: 'tabbed-pane:' + tabbedPane.getID() + ':editor',
            accept({session}) {
                if (session == null || session.payload == null || session.payload.type !== DND_CONTENT_TYPES.PLUGIN_SLOT) {
                    return {
                        accepted: false,
                        reason: 'unsupported-type'
                    };
                }

                return {
                    accepted: true,
                    effect: DND_EFFECTS.COPY
                };
            },
            drop({session}) {
                let payload = session != null && session.payload != null && session.payload.data != null
                    ? session.payload.data
                    : {};
                let title = typeof payload.label === 'string' && payload.label.length > 0
                    ? payload.label
                    : typeof payload.pluginName === 'string' && payload.pluginName.length > 0
                        ? payload.pluginName
                        : 'Dropped Item';
                let meta = {
                    title: title,
                    icon: payload.icon || null,
                    tooltip: payload.pluginName || null,
                    projectData: {
                        resourceRef: payload.pluginName || null,
                        dndPayload: payload,
                        dndContentType: DND_CONTENT_TYPES.PLUGIN_SLOT
                    }
                };

                if (tabbedPane.sender == null || typeof tabbedPane.sender.sendMessage !== 'function') {
                    return {
                        opened: false,
                        reason: 'sender-unavailable'
                    };
                }

                tabbedPane.sender.sendMessage({
                    head: 'job',
                    body: {
                        name: WORKSPACE_OPEN_CONTEXT,
                        meta: meta,
                        priority: 1
                    }
                });

                return {
                    opened: true,
                    title: title,
                    resourceRef: meta.projectData.resourceRef
                };
            }
        };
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
