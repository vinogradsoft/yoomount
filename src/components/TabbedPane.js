import Container from "./Container";
import TabbedPaneUI from "./ui/TabbedPaneUI";
import PropertyEvent from "./event/PropertyEvent";
import Tab from "./Tab";
import WorkspaceRuntime from "./WorkspaceRuntime";
import EditorHostRuntime from "./EditorHostRuntime";
import EditorCommandRuntime from "./EditorCommandRuntime";
import EditorEventLogRuntime from "./EditorEventLogRuntime";
import EditorUndoRuntime from "./EditorUndoRuntime";
import TaskRuntime from "./TaskRuntime";
import ContributionRegistry from "./ContributionRegistry";
import SnapshotHistoryRuntime from "./SnapshotHistoryRuntime";
import DocumentSessionManager from "./DocumentSessionManager";
import ActiveDocumentRouter from "./ActiveDocumentRouter";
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
        this.documentSessionManager = new DocumentSessionManager();
        this.activeDocumentRouter = new ActiveDocumentRouter(this.documentSessionManager);
        this.editorCommandRuntimes = new Map();
        this.editorEventLogRuntimes = new Map();
        this.editorUndoRuntimes = new Map();
        this.taskRuntimes = new Map();
        this.contributionRegistry = new ContributionRegistry(this.documentSessionManager);
        this.documentTypeModules = new Map();
        this.documentTypeModuleSessions = new Map();
        this.workspaceAdapter = new TabbedPaneWorkspaceAdapter(this, this.workspaceRuntime, this.editorHostRuntime, this.documentSessionManager);
        this.workspaceBridge = new TabbedPaneWorkspaceBridge(this);
        this.activeDocumentRouter.registerDefaultTarget('contribution', this.contributionRegistry);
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

    getDocumentSessionManager() {
        return this.documentSessionManager;
    }

    getActiveDocumentRouter() {
        return this.activeDocumentRouter;
    }

    getContributionRegistry() {
        return this.contributionRegistry;
    }

    registerDocumentTypeModule(documentType, module) {
        if (typeof documentType !== 'string' || documentType.length < 1 || module == null) {
            return false;
        }

        let current = this.documentTypeModules.get(documentType) || null;
        if (current === module) {
            return true;
        }

        if (current != null) {
            this.unregisterDocumentTypeModule(documentType);
        }

        this.documentTypeModules.set(documentType, module);

        if (typeof module.setTabbedPane === 'function') {
            module.setTabbedPane(this);
        }

        if (typeof module.install === 'function') {
            module.install({
                tabbedPane: this,
                documentType: documentType
            });
        }

        let sessions = this.documentSessionManager.getSessions();
        for (let i = 0; i < sessions.length; i++) {
            let session = sessions[i];
            if (session != null && typeof session.getDocumentType === 'function' && session.getDocumentType() === documentType) {
                this.attachDocumentTypeModuleSession(session.getSessionId(), documentType);
            }
        }

        return true;
    }

    unregisterDocumentTypeModule(documentType) {
        if (typeof documentType !== 'string' || documentType.length < 1) {
            return false;
        }

        let module = this.documentTypeModules.get(documentType) || null;
        if (module == null) {
            return false;
        }

        let attachedSessionIds = this.getAttachedDocumentTypeModuleSessions(documentType);
        for (let i = 0; i < attachedSessionIds.length; i++) {
            this.detachDocumentTypeModuleSession(attachedSessionIds[i], documentType);
        }

        if (typeof module.uninstall === 'function') {
            module.uninstall({
                tabbedPane: this,
                documentType: documentType
            });
        }

        this.documentTypeModules.delete(documentType);
        return true;
    }

    getDocumentTypeModule(documentType) {
        if (typeof documentType !== 'string' || documentType.length < 1) {
            return null;
        }
        return this.documentTypeModules.get(documentType) || null;
    }

    listDocumentTypeModules() {
        return Array.from(this.documentTypeModules.keys());
    }

    attachDocumentTypeModuleSession(sessionId, documentType) {
        if (typeof sessionId !== 'string' || sessionId.length < 1 || typeof documentType !== 'string' || documentType.length < 1) {
            return false;
        }

        let module = this.getDocumentTypeModule(documentType);
        let session = this.documentSessionManager.getSession(sessionId);
        if (module == null || session == null) {
            return false;
        }

        let attachedSessionIds = this.documentTypeModuleSessions.get(documentType);
        if (attachedSessionIds == null) {
            attachedSessionIds = new Set();
            this.documentTypeModuleSessions.set(documentType, attachedSessionIds);
        }

        if (attachedSessionIds.has(sessionId)) {
            return true;
        }

        let resourceRef = typeof session.getResourceRef === 'function' ? session.getResourceRef() : null;
        let commandRuntime = this.ensureEditorCommandRuntime(sessionId, {
            documentType: documentType,
            resourceRef: resourceRef
        });
        let eventLogRuntime = this.ensureEditorEventLogRuntime(sessionId, {
            documentType: documentType,
            resourceRef: resourceRef
        });
        let undoRuntime = this.ensureEditorUndoRuntime(sessionId, {
            documentType: documentType,
            resourceRef: resourceRef
        });
        let taskRuntime = this.ensureTaskRuntime(sessionId, {
            documentType: documentType,
            resourceRef: resourceRef
        });

        if (typeof module.attachSession === 'function') {
            module.attachSession({
                tabbedPane: this,
                documentType: documentType,
                session: session,
                commandRuntime: commandRuntime,
                eventLogRuntime: eventLogRuntime,
                undoRuntime: undoRuntime,
                taskRuntime: taskRuntime,
                contributionRegistry: this.contributionRegistry,
                activeDocumentRouter: this.activeDocumentRouter
            });
        }

        attachedSessionIds.add(sessionId);
        return true;
    }

    detachDocumentTypeModuleSession(sessionId, documentType) {
        if (typeof sessionId !== 'string' || sessionId.length < 1 || typeof documentType !== 'string' || documentType.length < 1) {
            return false;
        }

        let module = this.getDocumentTypeModule(documentType);
        let attachedSessionIds = this.documentTypeModuleSessions.get(documentType) || null;
        if (attachedSessionIds == null || !attachedSessionIds.has(sessionId)) {
            return false;
        }

        attachedSessionIds.delete(sessionId);
        if (attachedSessionIds.size === 0) {
            this.documentTypeModuleSessions.delete(documentType);
        }

        if (module != null && typeof module.detachSession === 'function') {
            module.detachSession({
                tabbedPane: this,
                documentType: documentType,
                sessionId: sessionId
            });
        }

        return true;
    }

    getAttachedDocumentTypeModuleSessions(documentType) {
        if (typeof documentType !== 'string' || documentType.length < 1) {
            return [];
        }

        let attachedSessionIds = this.documentTypeModuleSessions.get(documentType) || null;
        return attachedSessionIds != null ? Array.from(attachedSessionIds.values()) : [];
    }

    ensureEditorCommandRuntime(sessionId, {documentType = null, resourceRef = null} = {}) {
        if (typeof sessionId !== 'string' || sessionId.length < 1) {
            return null;
        }

        let eventLogRuntime = this.ensureEditorEventLogRuntime(sessionId, {
            documentType: documentType,
            resourceRef: resourceRef
        });
        let runtime = this.editorCommandRuntimes.get(sessionId) || null;
        if (runtime == null) {
            runtime = new EditorCommandRuntime({
                sessionId: sessionId,
                documentType: documentType,
                resourceRef: resourceRef,
                eventLogRuntime: eventLogRuntime
            });
            this.editorCommandRuntimes.set(sessionId, runtime);
            this.registerDocumentSessionTarget(sessionId, 'command', runtime);
        } else {
            runtime.updateSession({
                sessionId: sessionId,
                documentType: documentType,
                resourceRef: resourceRef
            });
            runtime.setEventLogRuntime(eventLogRuntime);
        }

        return runtime;
    }

    ensureEditorEventLogRuntime(sessionId, {documentType = null, resourceRef = null} = {}) {
        if (typeof sessionId !== 'string' || sessionId.length < 1) {
            return null;
        }

        let runtime = this.editorEventLogRuntimes.get(sessionId) || null;
        if (runtime == null) {
            runtime = new EditorEventLogRuntime({
                sessionId: sessionId,
                documentType: documentType,
                resourceRef: resourceRef
            });
            this.editorEventLogRuntimes.set(sessionId, runtime);
            this.registerDocumentSessionTarget(sessionId, 'eventLog', runtime);
        } else {
            runtime.updateSession({
                sessionId: sessionId,
                documentType: documentType,
                resourceRef: resourceRef
            });
        }

        return runtime;
    }

    ensureEditorUndoRuntime(sessionId, {documentType = null, resourceRef = null} = {}) {
        if (typeof sessionId !== 'string' || sessionId.length < 1) {
            return null;
        }

        let eventLogRuntime = this.ensureEditorEventLogRuntime(sessionId, {
            documentType: documentType,
            resourceRef: resourceRef
        });
        let runtime = this.editorUndoRuntimes.get(sessionId) || null;
        if (runtime == null) {
            runtime = new EditorUndoRuntime({
                sessionId: sessionId,
                documentType: documentType,
                resourceRef: resourceRef,
                historyRuntime: this.snapshotHistoryRuntime,
                sessionManager: this.documentSessionManager,
                eventLogRuntime: eventLogRuntime
            });
            this.editorUndoRuntimes.set(sessionId, runtime);
            this.registerDocumentSessionTarget(sessionId, 'undo', runtime);
        } else {
            runtime.updateSession({
                sessionId: sessionId,
                documentType: documentType,
                resourceRef: resourceRef
            });
            runtime.setHistoryRuntime(this.snapshotHistoryRuntime);
            runtime.setSessionManager(this.documentSessionManager);
            runtime.setEventLogRuntime(eventLogRuntime);
        }

        return runtime;
    }

    ensureTaskRuntime(sessionId, {documentType = null, resourceRef = null} = {}) {
        if (typeof sessionId !== 'string' || sessionId.length < 1) {
            return null;
        }

        let runtime = this.taskRuntimes.get(sessionId) || null;
        if (runtime == null) {
            runtime = new TaskRuntime({
                sessionId: sessionId,
                documentType: documentType,
                resourceRef: resourceRef
            });
            this.taskRuntimes.set(sessionId, runtime);
            this.registerDocumentSessionTarget(sessionId, 'task', runtime);
        } else {
            runtime.updateSession({
                sessionId: sessionId,
                documentType: documentType,
                resourceRef: resourceRef
            });
        }

        return runtime;
    }

    getEditorCommandRuntime(sessionId = null) {
        let resolvedSessionId = typeof sessionId === 'string' && sessionId.length > 0
            ? sessionId
            : this.documentSessionManager.getActiveSessionId();
        if (resolvedSessionId == null) {
            return null;
        }
        return this.editorCommandRuntimes.get(resolvedSessionId) || null;
    }

    getEditorEventLogRuntime(sessionId = null) {
        let resolvedSessionId = typeof sessionId === 'string' && sessionId.length > 0
            ? sessionId
            : this.documentSessionManager.getActiveSessionId();
        if (resolvedSessionId == null) {
            return null;
        }
        return this.editorEventLogRuntimes.get(resolvedSessionId) || null;
    }

    getEditorUndoRuntime(sessionId = null) {
        let resolvedSessionId = typeof sessionId === 'string' && sessionId.length > 0
            ? sessionId
            : this.documentSessionManager.getActiveSessionId();
        if (resolvedSessionId == null) {
            return null;
        }
        return this.editorUndoRuntimes.get(resolvedSessionId) || null;
    }

    getTaskRuntime(sessionId = null) {
        let resolvedSessionId = typeof sessionId === 'string' && sessionId.length > 0
            ? sessionId
            : this.documentSessionManager.getActiveSessionId();
        if (resolvedSessionId == null) {
            return null;
        }
        return this.taskRuntimes.get(resolvedSessionId) || null;
    }

    removeEditorCommandRuntime(sessionId) {
        if (typeof sessionId !== 'string' || sessionId.length < 1) {
            return false;
        }

        this.unregisterDocumentSessionTarget(sessionId, 'command');
        return this.editorCommandRuntimes.delete(sessionId);
    }

    removeEditorEventLogRuntime(sessionId) {
        if (typeof sessionId !== 'string' || sessionId.length < 1) {
            return false;
        }

        this.unregisterDocumentSessionTarget(sessionId, 'eventLog');
        return this.editorEventLogRuntimes.delete(sessionId);
    }

    removeEditorUndoRuntime(sessionId) {
        if (typeof sessionId !== 'string' || sessionId.length < 1) {
            return false;
        }

        this.unregisterDocumentSessionTarget(sessionId, 'undo');
        return this.editorUndoRuntimes.delete(sessionId);
    }

    removeTaskRuntime(sessionId) {
        if (typeof sessionId !== 'string' || sessionId.length < 1) {
            return false;
        }

        this.unregisterDocumentSessionTarget(sessionId, 'task');
        return this.taskRuntimes.delete(sessionId);
    }

    registerDocumentSessionTarget(sessionId, channel, target) {
        return this.activeDocumentRouter.registerSessionTarget(sessionId, channel, target);
    }

    unregisterDocumentSessionTarget(sessionId, channel) {
        return this.activeDocumentRouter.unregisterSessionTarget(sessionId, channel);
    }

    registerDocumentTypeTarget(documentType, channel, target) {
        return this.activeDocumentRouter.registerDocumentTypeTarget(documentType, channel, target);
    }

    unregisterDocumentTypeTarget(documentType, channel) {
        return this.activeDocumentRouter.unregisterDocumentTypeTarget(documentType, channel);
    }

    registerDefaultDocumentTarget(channel, target) {
        return this.activeDocumentRouter.registerDefaultTarget(channel, target);
    }

    unregisterDefaultDocumentTarget(channel) {
        return this.activeDocumentRouter.unregisterDefaultTarget(channel);
    }

    routeActiveDocument(channel, actionName, payload = null) {
        return this.activeDocumentRouter.route(channel, actionName, payload);
    }

    buildActiveDocumentPlanRequest(input = null) {
        return this.routeActiveDocument('planning', 'buildRequest', input);
    }

    validateActiveDocumentPlan(input = null) {
        return this.routeActiveDocument('planning', 'validatePlan', input);
    }

    executeActiveDocumentPlan(input = null) {
        return this.routeActiveDocument('planning', 'executePlan', input);
    }

    runActiveDocumentLocalPlanning(input = null) {
        return this.routeActiveDocument('planning', 'runLocal', input);
    }

    runActiveDocumentRemotePlanning(input = null) {
        return this.routeActiveDocument('planning', 'runRemote', input);
    }

    registerContribution(descriptor) {
        return this.contributionRegistry.registerContribution(descriptor);
    }

    registerDefaultContribution(descriptor) {
        return this.contributionRegistry.registerDefaultContribution(descriptor);
    }

    registerDocumentTypeContribution(documentType, descriptor) {
        return this.contributionRegistry.registerDocumentTypeContribution(documentType, descriptor);
    }

    registerSessionContribution(sessionId, descriptor) {
        return this.contributionRegistry.registerSessionContribution(sessionId, descriptor);
    }

    unregisterContribution(idOrKey, scope = null) {
        return this.contributionRegistry.unregisterContribution(idOrKey, scope);
    }

    getContribution(idOrKey, scope = null) {
        return this.contributionRegistry.getContribution(idOrKey, scope);
    }

    listContributions(filter = null) {
        return this.contributionRegistry.listContributions(filter);
    }

    getActiveDocumentContributions(filter = null) {
        let resolved = this.routeActiveDocument('contribution', 'resolve', filter);
        return Array.isArray(resolved) ? resolved : [];
    }

    executeActiveDocumentCommand(command) {
        return this.routeActiveDocument('command', 'execute', command);
    }

    executeActiveDocumentCommands(commands) {
        return this.routeActiveDocument('command', 'executeBatch', commands);
    }

    captureActiveDocumentSnapshot(input) {
        return this.routeActiveDocument('undo', 'capture', input);
    }

    getCurrentActiveDocumentSnapshot(input = null) {
        return this.routeActiveDocument('undo', 'getCurrentSnapshot', input);
    }

    canUndoActiveDocument(input = null) {
        return this.routeActiveDocument('undo', 'canUndo', input) === true;
    }

    canRedoActiveDocument(input = null) {
        return this.routeActiveDocument('undo', 'canRedo', input) === true;
    }

    undoActiveDocument(input = null) {
        return this.routeActiveDocument('undo', 'undo', input);
    }

    redoActiveDocument(input = null) {
        return this.routeActiveDocument('undo', 'redo', input);
    }

    runActiveDocumentTask(taskInput) {
        return this.routeActiveDocument('task', 'run', taskInput);
    }

    cancelActiveDocumentTask(taskId, reason = null) {
        return this.routeActiveDocument('task', 'cancel', {
            taskId: taskId,
            reason: reason
        });
    }

    captureWorkspaceSnapshot(state, messageKey = null) {
        return this.captureActiveDocumentSnapshot({
            state: state,
            messageKey: messageKey
        });
    }

    getCurrentWorkspaceSnapshot() {
        return this.getCurrentActiveDocumentSnapshot();
    }

    canUndoWorkspaceSnapshot() {
        return this.canUndoActiveDocument();
    }

    canRedoWorkspaceSnapshot() {
        return this.canRedoActiveDocument();
    }

    undoWorkspaceSnapshot() {
        return this.undoActiveDocument();
    }

    redoWorkspaceSnapshot() {
        return this.redoActiveDocument();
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
        super.buildFromEnvironment(environment);
    }

    toConfig({legacy = false} = {}) {
        let env = super.toConfig({legacy: legacy});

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
            feedbackLabel: 'Workspace editor',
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
