import WorkspaceRuntime from "./WorkspaceRuntime";
import EditorHostRuntime from "./EditorHostRuntime";
import EditorCommandRuntime from "./EditorCommandRuntime";
import EditorEventLogRuntime from "./EditorEventLogRuntime";
import EditorUndoRuntime from "./EditorUndoRuntime";
import TaskRuntime from "./TaskRuntime";
import DocumentContributionRegistry from "./DocumentContributionRegistry";
import SnapshotHistoryRuntime from "./SnapshotHistoryRuntime";
import DocumentSessionManager from "./DocumentSessionManager";
import ActiveDocumentRouter from "./ActiveDocumentRouter";
import TabbedPaneWorkspaceAdapter from "./TabbedPaneWorkspaceAdapter";
import TabbedPaneWorkspaceBridge from "./TabbedPaneWorkspaceBridge";
import PropertyEvent from "./event/PropertyEvent";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "../dnd/DnDConstants";
import {WORKSPACE_OPEN_CONTEXT} from "./WorkspaceIntentNames";

export default class TabbedPaneLegacyRuntime {

    constructor(tabbedPane) {
        this.tabbedPane = tabbedPane;
        this.workspaceRuntime = new WorkspaceRuntime();
        this.editorHostRuntime = new EditorHostRuntime(tabbedPane);
        this.snapshotHistoryRuntime = new SnapshotHistoryRuntime();
        this.documentSessionManager = new DocumentSessionManager();
        this.activeDocumentRouter = new ActiveDocumentRouter(this.documentSessionManager);
        this.editorCommandRuntimes = new Map();
        this.editorEventLogRuntimes = new Map();
        this.editorUndoRuntimes = new Map();
        this.taskRuntimes = new Map();
        this.contributionRegistry = new DocumentContributionRegistry(this.documentSessionManager);
        this.documentTypeModules = new Map();
        this.documentTypeModuleSessions = new Map();
        this.workspaceAdapter = new TabbedPaneWorkspaceAdapter(
            tabbedPane,
            this.workspaceRuntime,
            this.editorHostRuntime,
            this.documentSessionManager
        );
        this.workspaceBridge = new TabbedPaneWorkspaceBridge(tabbedPane);
        this.activeDocumentRouter.registerDefaultTarget("contribution", this.contributionRegistry);
    }

    attachTo(tabbedPane) {
        tabbedPane.workspaceRuntime = this.workspaceRuntime;
        tabbedPane.editorHostRuntime = this.editorHostRuntime;
        tabbedPane.snapshotHistoryRuntime = this.snapshotHistoryRuntime;
        tabbedPane.documentSessionManager = this.documentSessionManager;
        tabbedPane.activeDocumentRouter = this.activeDocumentRouter;
        tabbedPane.editorCommandRuntimes = this.editorCommandRuntimes;
        tabbedPane.editorEventLogRuntimes = this.editorEventLogRuntimes;
        tabbedPane.editorUndoRuntimes = this.editorUndoRuntimes;
        tabbedPane.taskRuntimes = this.taskRuntimes;
        tabbedPane.contributionRegistry = this.contributionRegistry;
        tabbedPane.documentTypeModules = this.documentTypeModules;
        tabbedPane.documentTypeModuleSessions = this.documentTypeModuleSessions;
        tabbedPane.workspaceAdapter = this.workspaceAdapter;
        tabbedPane.workspaceBridge = this.workspaceBridge;
        this.installLegacyApi(tabbedPane);
    }

    installLegacyApi(tabbedPane) {
        let legacyApi = {
            getAcceptMessageMap: this.getAcceptMessageMap.bind(this),
            openContext: this.openContext.bind(this),
            selectContext: this.selectContext.bind(this),
            closeContext: this.closeContext.bind(this),
            closeActiveContext: this.closeActiveContext.bind(this),
            openWorkspaceContext: this.openWorkspaceContext.bind(this),
            registerEditorView: this.registerEditorView.bind(this),
            unregisterEditorView: this.unregisterEditorView.bind(this),
            setActiveWorkspaceView: this.setActiveWorkspaceView.bind(this),
            setEditorManager: this.setEditorManager.bind(this),
            getEditorManager: this.getEditorManager.bind(this),
            setDataManager: this.setDataManager.bind(this),
            getDataManager: this.getDataManager.bind(this),
            getSnapshotHistoryRuntime: this.getSnapshotHistoryRuntime.bind(this),
            getDocumentSessionManager: this.getDocumentSessionManager.bind(this),
            getActiveDocumentRouter: this.getActiveDocumentRouter.bind(this),
            getContributionRegistry: this.getContributionRegistry.bind(this),
            removeTabOf: this.removeTabOf.bind(this),
            closeWorkspaceContext: this.closeWorkspaceContext.bind(this),
            closeActiveWorkspaceContext: this.closeActiveWorkspaceContext.bind(this),
            moveWorkspaceContextBefore: this.moveWorkspaceContextBefore.bind(this),
            getSelectedTabIndex: this.getSelectedTabIndex.bind(this),
            getTabIndexOf: this.getTabIndexOf.bind(this),
            getSelectedTabContextId: this.getSelectedTabContextId.bind(this),
            getDisabledTabIndexes: this.getDisabledTabIndexes.bind(this),
            setSelectedTab: this.setSelectedTab.bind(this),
            selectWorkspaceContext: this.selectWorkspaceContext.bind(this),
            addDisabledTabIndexes: this.addDisabledTabIndexes.bind(this),
            removeDisabledTabIndexes: this.removeDisabledTabIndexes.bind(this),
            isSelectedTab: this.isSelectedTab.bind(this),
            isDisabledTab: this.isDisabledTab.bind(this),
            getWorkspaceRuntime: this.getWorkspaceRuntime.bind(this),
            getEditorHostRuntime: this.getEditorHostRuntime.bind(this),
            getWorkspaceAdapter: this.getWorkspaceAdapter.bind(this),
            getWorkspaceBridge: this.getWorkspaceBridge.bind(this),
            getTabDescriptors: this.getTabDescriptors.bind(this),
            registerDocumentTypeModule: this.registerDocumentTypeModule.bind(this),
            unregisterDocumentTypeModule: this.unregisterDocumentTypeModule.bind(this),
            getDocumentTypeModule: this.getDocumentTypeModule.bind(this),
            listDocumentTypeModules: this.listDocumentTypeModules.bind(this),
            attachDocumentTypeModuleSession: this.attachDocumentTypeModuleSession.bind(this),
            detachDocumentTypeModuleSession: this.detachDocumentTypeModuleSession.bind(this),
            getAttachedDocumentTypeModuleSessions: this.getAttachedDocumentTypeModuleSessions.bind(this),
            ensureEditorCommandRuntime: this.ensureEditorCommandRuntime.bind(this),
            ensureEditorEventLogRuntime: this.ensureEditorEventLogRuntime.bind(this),
            ensureEditorUndoRuntime: this.ensureEditorUndoRuntime.bind(this),
            ensureTaskRuntime: this.ensureTaskRuntime.bind(this),
            getEditorCommandRuntime: this.getEditorCommandRuntime.bind(this),
            getEditorEventLogRuntime: this.getEditorEventLogRuntime.bind(this),
            getEditorUndoRuntime: this.getEditorUndoRuntime.bind(this),
            getTaskRuntime: this.getTaskRuntime.bind(this),
            removeEditorCommandRuntime: this.removeEditorCommandRuntime.bind(this),
            removeEditorEventLogRuntime: this.removeEditorEventLogRuntime.bind(this),
            removeEditorUndoRuntime: this.removeEditorUndoRuntime.bind(this),
            removeTaskRuntime: this.removeTaskRuntime.bind(this),
            registerDocumentSessionTarget: this.registerDocumentSessionTarget.bind(this),
            unregisterDocumentSessionTarget: this.unregisterDocumentSessionTarget.bind(this),
            registerDocumentTypeTarget: this.registerDocumentTypeTarget.bind(this),
            unregisterDocumentTypeTarget: this.unregisterDocumentTypeTarget.bind(this),
            registerDefaultDocumentTarget: this.registerDefaultDocumentTarget.bind(this),
            unregisterDefaultDocumentTarget: this.unregisterDefaultDocumentTarget.bind(this),
            routeActiveDocument: this.routeActiveDocument.bind(this),
            buildActiveDocumentPlanRequest: this.buildActiveDocumentPlanRequest.bind(this),
            validateActiveDocumentPlan: this.validateActiveDocumentPlan.bind(this),
            executeActiveDocumentPlan: this.executeActiveDocumentPlan.bind(this),
            runActiveDocumentLocalPlanning: this.runActiveDocumentLocalPlanning.bind(this),
            runActiveDocumentRemotePlanning: this.runActiveDocumentRemotePlanning.bind(this),
            registerContribution: this.registerContribution.bind(this),
            registerDefaultContribution: this.registerDefaultContribution.bind(this),
            registerDocumentTypeContribution: this.registerDocumentTypeContribution.bind(this),
            registerSessionContribution: this.registerSessionContribution.bind(this),
            unregisterContribution: this.unregisterContribution.bind(this),
            getContribution: this.getContribution.bind(this),
            listContributions: this.listContributions.bind(this),
            getActiveDocumentContributions: this.getActiveDocumentContributions.bind(this),
            executeActiveDocumentCommand: this.executeActiveDocumentCommand.bind(this),
            executeActiveDocumentCommands: this.executeActiveDocumentCommands.bind(this),
            captureActiveDocumentSnapshot: this.captureActiveDocumentSnapshot.bind(this),
            getCurrentActiveDocumentSnapshot: this.getCurrentActiveDocumentSnapshot.bind(this),
            canUndoActiveDocument: this.canUndoActiveDocument.bind(this),
            canRedoActiveDocument: this.canRedoActiveDocument.bind(this),
            undoActiveDocument: this.undoActiveDocument.bind(this),
            redoActiveDocument: this.redoActiveDocument.bind(this),
            runActiveDocumentTask: this.runActiveDocumentTask.bind(this),
            cancelActiveDocumentTask: this.cancelActiveDocumentTask.bind(this),
            captureWorkspaceSnapshot: this.captureWorkspaceSnapshot.bind(this),
            getCurrentWorkspaceSnapshot: this.getCurrentWorkspaceSnapshot.bind(this),
            canUndoWorkspaceSnapshot: this.canUndoWorkspaceSnapshot.bind(this),
            canRedoWorkspaceSnapshot: this.canRedoWorkspaceSnapshot.bind(this),
            undoWorkspaceSnapshot: this.undoWorkspaceSnapshot.bind(this),
            redoWorkspaceSnapshot: this.redoWorkspaceSnapshot.bind(this),
            getDnDTargetSpec: this.getDnDTargetSpec.bind(this)
        };

        let names = Object.keys(legacyApi);
        for (let i = 0; i < names.length; i++) {
            let name = names[i];
            if (typeof tabbedPane[name] !== "function") {
                tabbedPane[name] = legacyApi[name];
            }
        }
    }

    getAcceptMessageMap() {
        return this.workspaceBridge.getAcceptMessageMap();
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

    openWorkspaceContext(input = {}) {
        return this.workspaceAdapter.openContext(input);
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

    setEditorManager(manager) {
        let tabbedPane = this.tabbedPane;
        let oldValue = tabbedPane.editorManager;
        tabbedPane.editorManager = manager;
        this.editorHostRuntime.setManager(manager);
        let event = new PropertyEvent(tabbedPane, 'EDITOR_MANAGER_CHANGED', oldValue, manager);
        tabbedPane.contextSupport.getSupport(tabbedPane).executeEvent(event);
    }

    getEditorManager() {
        return this.tabbedPane.editorManager;
    }

    setDataManager(manager) {
        let tabbedPane = this.tabbedPane;
        let oldValue = tabbedPane.dataManager;
        tabbedPane.dataManager = manager;
        this.snapshotHistoryRuntime.setDataManager(manager);
        let event = new PropertyEvent(tabbedPane, 'DATA_MANAGER_CHANGED', oldValue, manager);
        tabbedPane.contextSupport.getSupport(tabbedPane).executeEvent(event);
    }

    getDataManager() {
        return this.tabbedPane.dataManager;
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

    removeTabOf(title) {
        let tabs = this.tabbedPane.getTabs();
        if (tabs.length === 0) {
            return null;
        }
        let target = tabs.find((tab) => tab.getLabel() === title);
        if (typeof target === "undefined") {
            return null;
        }
        return this.workspaceAdapter.closeTabByContextId(target.getID());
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
        return this.tabbedPane.selectedModel.getDisabledIndexes();
    }

    setSelectedTab(index) {
        this.workspaceAdapter.setSelectedTabByIndex(index);
    }

    selectWorkspaceContext(contextId) {
        return this.workspaceAdapter.selectTabByContextId(contextId);
    }

    addDisabledTabIndexes(ids) {
        this.tabbedPane.selectedModel.addDisabledIndexes(ids);
        this.workspaceAdapter.setContextsDisabled(ids, true);
    }

    removeDisabledTabIndexes(ids) {
        this.tabbedPane.selectedModel.removeDisabledIndexes(ids);
        this.workspaceAdapter.setContextsDisabled(ids, false);
    }

    isSelectedTab() {
        return this.tabbedPane.selectedModel.isSelected();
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
            module.setTabbedPane(this.tabbedPane);
        }

        if (typeof module.install === 'function') {
            module.install({
                tabbedPane: this.tabbedPane,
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
                tabbedPane: this.tabbedPane,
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
                tabbedPane: this.tabbedPane,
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
                tabbedPane: this.tabbedPane,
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

    getDnDTargetSpec() {
        let tabbedPane = this.tabbedPane;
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
