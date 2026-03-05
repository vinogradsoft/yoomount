import Tab from "./Tab";

export default class TabbedPaneWorkspaceAdapter {

    constructor(tabbedPane, runtime, editorHostRuntime = null, documentSessionManager = null) {
        this.tabbedPane = tabbedPane;
        this.runtime = runtime;
        this.editorHostRuntime = editorHostRuntime;
        this.documentSessionManager = documentSessionManager;
    }

    openContext(input = {}) {
        let projectData = this.resolveProjectData(input.projectData);
        let label = this.resolveLabel(input.title);
        let tooltip = this.resolveTooltip(input.tooltip, label);
        let icon = this.resolveIcon(input.icon);
        let activeViewId = this.resolveInitialViewId(input.editorType);
        let resourceRef = this.resolveResourceRef(input, projectData);
        let documentType = this.resolveDocumentType(input, projectData);
        let sessionId = this.openDocumentSession(input, {
            label: label,
            resourceRef: resourceRef,
            documentType: documentType,
            activeViewId: activeViewId
        });

        let tab = new Tab();
        tab.setLabel(label);
        tab.setTooltipText(tooltip);
        tab.setIcon(icon);

        this.tabbedPane.addTo('tab', tab);
        let contextId = tab.getID();

        projectData.projectId = contextId;

        this.runtime.openContext({
            id: contextId,
            label: label,
            icon: icon,
            tooltip: tooltip,
            resourceRef: resourceRef,
            projectData: projectData,
            stateRef: contextId,
            documentSessionId: sessionId,
            documentType: documentType,
            activeViewId: activeViewId,
            disabled: false,
            dirty: !!input.dirty,
            activate: true
        });

        this.syncSnapshotHistoryContext(contextId);
        this.syncEditorHostContext(contextId);
        this.syncDocumentSessionContext(contextId);
        this.syncSelectionModel();
        return contextId;
    }

    closeTabByContextId(contextId) {
        let removed = this.removeTabComponentByContextId(contextId);
        if (removed == null) {
            return null;
        }

        this.runtime.closeContext(contextId);
        this.detachSnapshotHistoryContext(contextId);
        this.detachEditorHostContext(contextId);
        this.detachDocumentSessionContext(contextId);
        this.clearDisabledContext(contextId);
        this.syncSnapshotHistorySelection();
        this.syncEditorHostSelection();
        this.syncDocumentSessionSelection();
        this.syncSelectionModel();
        return removed;
    }

    closeActiveTab() {
        let activeContextId = this.runtime.getActiveContextId();
        if (activeContextId == null) {
            return null;
        }
        return this.closeTabByContextId(activeContextId);
    }

    moveTabBefore(sourceContextId, targetContextId) {
        if (!this.runtime.moveContextBefore(sourceContextId, targetContextId)) {
            return false;
        }

        if (!this.tabbedPane.moveTabComponentBefore(sourceContextId, targetContextId)) {
            return false;
        }

        this.syncSelectionModel();
        return true;
    }

    selectTabByContextId(contextId) {
        if (!this.runtime.selectContext(contextId)) {
            return false;
        }
        this.syncSnapshotHistorySelection();
        this.syncEditorHostSelection();
        this.syncDocumentSessionSelection();
        this.syncSelectionModel();
        return true;
    }

    setSelectedTabByIndex(index) {
        if (index === -1) {
            this.runtime.clearActiveContext();
            this.syncEditorHostSelection();
            this.syncDocumentSessionSelection();
            this.syncSelectionModel();
            return true;
        }

        let contextId = this.getContextIdByTabIndex(index);
        if (contextId == null) {
            return false;
        }

        return this.selectTabByContextId(contextId);
    }

    getSelectedContextId() {
        return this.runtime.getActiveContextId();
    }

    getSelectedTabIndex() {
        let activeContextId = this.runtime.getActiveContextId();
        if (activeContextId == null) {
            return -1;
        }
        return this.getTabIndexByContextId(activeContextId);
    }

    getTabIndexByContextId(contextId) {
        let tabs = this.tabbedPane.getTabs();
        return tabs.findIndex(tab => tab.getID() === contextId);
    }

    getContextIdByTabIndex(index) {
        let tabs = this.tabbedPane.getTabs();
        if (index < 0 || index >= tabs.length) {
            return null;
        }
        return tabs[index].getID();
    }

    setContextsDisabled(ids, disabled) {
        if (!Array.isArray(ids)) {
            return;
        }
        for (let i = 0; i < ids.length; i++) {
            let id = ids[i];
            this.runtime.setContextDisabled(id, disabled);
        }
    }

    isContextDisabled(contextId) {
        let context = this.runtime.getContext(contextId);
        if (context == null) {
            return false;
        }
        return !!context.disabled;
    }

    toTabDescriptors() {
        return this.runtime.toTabDescriptors();
    }

    registerEditorView(view) {
        if (this.editorHostRuntime == null) {
            return false;
        }

        let descriptor = this.resolveEditorViewDescriptor(view);
        if (descriptor == null) {
            return false;
        }

        this.syncEditorComponentRegistration(view, descriptor.viewId);
        return this.editorHostRuntime.registerView(descriptor);
    }

    unregisterEditorView(viewId) {
        if (this.editorHostRuntime == null) {
            return false;
        }

        let manager = this.tabbedPane.getEditorManager();
        let removedEditor = null;
        if (manager && typeof manager.unregisterEditor === 'function') {
            removedEditor = manager.unregisterEditor(viewId);
        }

        if (removedEditor != null && typeof removedEditor.dispose === 'function') {
            removedEditor.dispose();
        }

        return this.editorHostRuntime.unregisterView(viewId);
    }

    setActiveWorkspaceView(contextId, viewId) {
        if (!this.runtime.setActiveView(contextId, viewId)) {
            return false;
        }

        if (this.editorHostRuntime != null) {
            this.editorHostRuntime.setActiveView(contextId, viewId);
            this.syncEditorHostSelection();
        }

        this.syncDocumentSessionView(contextId);

        return true;
    }

    syncEditorHostContext(contextId) {
        if (this.editorHostRuntime == null) {
            return;
        }
        let context = this.runtime.getContext(contextId);
        if (context == null) {
            return;
        }
        this.editorHostRuntime.attachContext(context);
        this.syncEditorHostSelection();
    }

    syncDocumentSessionContext(contextId) {
        if (this.documentSessionManager == null) {
            return;
        }

        let context = this.runtime.getContext(contextId);
        if (context == null || this.resolveNullable(context.documentSessionId) == null) {
            return;
        }

        this.documentSessionManager.attachContext(context.documentSessionId, contextId, {
            activate: contextId === this.runtime.getActiveContextId()
        });
        this.documentSessionManager.updateSession({
            sessionId: context.documentSessionId,
            documentType: this.resolveNullable(context.documentType),
            resourceRef: this.resolveNullable(context.resourceRef),
            activeContextId: contextId === this.runtime.getActiveContextId() ? contextId : null,
            activeViewId: this.resolveNullable(context.activeViewId),
            dirty: !!context.dirty
        });
        this.tabbedPane.ensureEditorCommandRuntime(context.documentSessionId, {
            documentType: this.resolveNullable(context.documentType),
            resourceRef: this.resolveNullable(context.resourceRef)
        });
        this.tabbedPane.ensureEditorUndoRuntime(context.documentSessionId, {
            documentType: this.resolveNullable(context.documentType),
            resourceRef: this.resolveNullable(context.resourceRef)
        });
        this.tabbedPane.ensureTaskRuntime(context.documentSessionId, {
            documentType: this.resolveNullable(context.documentType),
            resourceRef: this.resolveNullable(context.resourceRef)
        });
        this.tabbedPane.attachDocumentTypeModuleSession(context.documentSessionId, this.resolveNullable(context.documentType));
    }

    syncSnapshotHistoryContext(contextId) {
        let historyRuntime = this.tabbedPane.getSnapshotHistoryRuntime();
        if (historyRuntime == null) {
            return;
        }
        historyRuntime.openContext(contextId);
    }

    detachSnapshotHistoryContext(contextId) {
        let historyRuntime = this.tabbedPane.getSnapshotHistoryRuntime();
        if (historyRuntime == null) {
            return;
        }
        historyRuntime.closeContext(contextId);
    }

    syncSnapshotHistorySelection() {
        let historyRuntime = this.tabbedPane.getSnapshotHistoryRuntime();
        if (historyRuntime == null) {
            return;
        }

        let activeContextId = this.runtime.getActiveContextId();
        if (activeContextId == null) {
            return;
        }

        historyRuntime.selectContext(activeContextId);
    }

    detachEditorHostContext(contextId) {
        if (this.editorHostRuntime == null) {
            return;
        }
        this.editorHostRuntime.detachContext(contextId);
    }

    detachDocumentSessionContext(contextId) {
        if (this.documentSessionManager == null) {
            return;
        }
        let sessionId = this.documentSessionManager.getSessionIdByContextId(contextId);
        let session = sessionId != null ? this.documentSessionManager.getSession(sessionId) : null;
        let documentType = session != null && typeof session.getDocumentType === 'function'
            ? session.getDocumentType()
            : null;
        this.documentSessionManager.detachContext(contextId);
        if (sessionId != null && this.documentSessionManager.getSession(sessionId) == null) {
            this.tabbedPane.detachDocumentTypeModuleSession(sessionId, documentType);
            this.tabbedPane.removeEditorCommandRuntime(sessionId);
            this.tabbedPane.removeEditorEventLogRuntime(sessionId);
            this.tabbedPane.removeEditorUndoRuntime(sessionId);
            this.tabbedPane.removeTaskRuntime(sessionId);
        }
    }

    syncEditorHostSelection() {
        if (this.editorHostRuntime == null) {
            return;
        }
        let activeContextId = this.runtime.getActiveContextId();
        if (activeContextId == null) {
            let previousActiveContextId = this.editorHostRuntime.getActiveContextId();
            if (previousActiveContextId != null) {
                this.editorHostRuntime.deactivate(previousActiveContextId);
            }
            return;
        }

        let context = this.runtime.getContext(activeContextId);
        if (context == null) {
            return;
        }
        this.editorHostRuntime.activate(context);
    }

    syncDocumentSessionSelection() {
        if (this.documentSessionManager == null) {
            return;
        }

        let activeContextId = this.runtime.getActiveContextId();
        if (activeContextId == null) {
            return;
        }

        let context = this.runtime.getContext(activeContextId);
        if (context == null || this.resolveNullable(context.documentSessionId) == null) {
            return;
        }

        this.documentSessionManager.selectSession(context.documentSessionId);
        this.documentSessionManager.setSessionActiveContext(context.documentSessionId, activeContextId);
        this.documentSessionManager.setSessionActiveView(context.documentSessionId, context.activeViewId);
        this.documentSessionManager.setSessionDirty(context.documentSessionId, !!context.dirty);
    }

    syncDocumentSessionView(contextId) {
        if (this.documentSessionManager == null) {
            return;
        }

        let context = this.runtime.getContext(contextId);
        if (context == null || this.resolveNullable(context.documentSessionId) == null) {
            return;
        }

        this.documentSessionManager.setSessionActiveView(context.documentSessionId, context.activeViewId);
        if (contextId === this.runtime.getActiveContextId()) {
            this.documentSessionManager.selectSession(context.documentSessionId);
            this.documentSessionManager.setSessionActiveContext(context.documentSessionId, contextId);
        }
    }

    syncSelectionModel() {
        let selectedModel = this.tabbedPane.getSelectedModel();
        if (!selectedModel) {
            return;
        }

        let selectedIndex = this.getSelectedTabIndex();
        if (selectedIndex === -1) {
            if (selectedModel.isSelected()) {
                selectedModel.clearSelection();
            }
            return;
        }

        if (selectedModel.getSelectedIndex() !== selectedIndex) {
            selectedModel.setSelectedIndex(selectedIndex);
        }
    }

    removeTabComponentByContextId(contextId) {
        let idx = this.getTabIndexByContextId(contextId);
        if (idx === -1) {
            return null;
        }
        let tabs = this.tabbedPane.getTabs();
        let tab = tabs[idx];
        if (tab == null) {
            return null;
        }
        return this.tabbedPane.removeComponentOf(tab.getID());
    }

    clearDisabledContext(contextId) {
        let selectedModel = this.tabbedPane.getSelectedModel();
        if (!selectedModel) {
            return;
        }
        selectedModel.removeDisabledIndex(contextId);
    }

    resolveProjectData(projectData) {
        if (projectData && typeof projectData === 'object') {
            return projectData;
        }
        return {};
    }

    resolveLabel(title) {
        if (typeof title === 'string' && title.length > 0) {
            return title;
        }
        let tabIndex = this.tabbedPane.getTabs().length + 1;
        return "Tab " + tabIndex;
    }

    resolveTooltip(tooltip, fallbackLabel) {
        if (typeof tooltip === 'string' && tooltip.length > 0) {
            return tooltip;
        }
        return fallbackLabel;
    }

    resolveIcon(icon) {
        return this.resolveNullable(icon);
    }

    openDocumentSession(input, {label, resourceRef, documentType, activeViewId}) {
        if (this.documentSessionManager == null) {
            return null;
        }

        let requestedSessionId = this.resolveNullable(input.sessionId);
        let existingSession = requestedSessionId != null
            ? this.documentSessionManager.getSession(requestedSessionId)
            : null;
        let sessionTitle = this.resolveSessionTitle(input, label, existingSession == null);

        let sessionId = this.documentSessionManager.openSession({
            sessionId: requestedSessionId,
            documentType: documentType,
            resourceRef: resourceRef,
            title: sessionTitle,
            lifecycleState: this.resolveLifecycleState(input.lifecycleState),
            activeViewId: activeViewId,
            version: this.resolveVersion(input.version),
            readOnly: !!input.readOnly,
            dirty: !!input.dirty,
            documentData: this.resolveDocumentData(input.documentData),
            meta: this.resolveSessionMeta(input.sessionMeta),
            activate: true
        });

        this.tabbedPane.ensureEditorCommandRuntime(sessionId, {
            documentType: documentType,
            resourceRef: resourceRef
        });
        this.tabbedPane.ensureTaskRuntime(sessionId, {
            documentType: documentType,
            resourceRef: resourceRef
        });

        return sessionId;
    }

    resolveInitialViewId(editorType) {
        let explicitViewId = this.resolveNullable(editorType);
        if (explicitViewId != null) {
            return explicitViewId;
        }

        if (this.editorHostRuntime == null) {
            return null;
        }

        if (typeof this.editorHostRuntime.hasView === 'function' && this.editorHostRuntime.hasView('visual')) {
            return 'visual';
        }

        if (typeof this.editorHostRuntime.getViews === 'function') {
            let views = this.editorHostRuntime.getViews();
            if (Array.isArray(views) && views.length > 0) {
                let firstView = views[0];
                if (firstView != null && typeof firstView.viewId === 'string' && firstView.viewId.length > 0) {
                    return firstView.viewId;
                }
            }
        }

        return null;
    }

    resolveNullable(value) {
        if (typeof value === "undefined") {
            return null;
        }
        return value;
    }

    resolveResourceRef(input, projectData) {
        let explicit = this.resolveNullable(input.resourceRef);
        if (explicit != null) {
            return explicit;
        }
        return this.resolveNullable(projectData.resourceRef);
    }

    resolveDocumentType(input, projectData) {
        let explicit = this.resolveNullable(input.documentType);
        if (explicit != null) {
            return explicit;
        }

        let projectDocumentType = this.resolveNullable(projectData.documentType);
        if (projectDocumentType != null) {
            return projectDocumentType;
        }

        let resourceRef = this.resolveResourceRef(input, projectData);
        if (typeof resourceRef === 'string' && resourceRef.indexOf('workspace-document:') === 0) {
            return 'workspace-document';
        }

        if (typeof projectData.source === 'string' && projectData.source.length > 0) {
            return 'workspace-document';
        }

        if (typeof projectData.dndContentType === 'string' && projectData.dndContentType.length > 0) {
            return 'workspace-document';
        }

        return null;
    }

    resolveSessionTitle(input, fallbackLabel, allowFallback) {
        let explicit = this.resolveNullable(input.sessionTitle);
        if (explicit != null) {
            return explicit;
        }
        return allowFallback ? fallbackLabel : null;
    }

    resolveLifecycleState(lifecycleState) {
        let normalized = this.resolveNullable(lifecycleState);
        return normalized != null ? normalized : 'editing';
    }

    resolveVersion(version) {
        return Number.isInteger(version) ? version : null;
    }

    resolveDocumentData(documentData) {
        return this.resolveNullable(documentData);
    }

    resolveSessionMeta(sessionMeta) {
        return this.resolveNullable(sessionMeta);
    }

    resolveEditorViewDescriptor(view) {
        if (!view || typeof view !== 'object') {
            return null;
        }

        if (typeof view.viewId === 'string' && view.viewId.length > 0) {
            return {
                viewId: view.viewId,
                type: typeof view.type === 'string' ? view.type : view.viewId,
                providerName: typeof view.providerName === 'string' ? view.providerName : '',
                capabilities: Array.isArray(view.capabilities) ? view.capabilities.slice() : []
            };
        }

        if (typeof view.getType === 'function') {
            let viewId = view.getType();
            if (typeof viewId !== 'string' || viewId.length === 0) {
                return null;
            }
            return {
                viewId: viewId,
                type: viewId,
                providerName: typeof view.getName === 'function' ? view.getName() : '',
                capabilities: []
            };
        }

        return null;
    }

    syncEditorComponentRegistration(view, viewId) {
        let manager = this.tabbedPane.getEditorManager();
        let editor = this.resolveEditorComponent(view);
        if (!manager || !editor || typeof manager.registerEditor !== 'function') {
            return;
        }

        if (manager.editors && typeof manager.editors.has === 'function' && manager.editors.has(viewId)) {
            return;
        }

        manager.registerEditor(editor);
    }

    resolveEditorComponent(view) {
        if (view && typeof view.getType === 'function') {
            return view;
        }
        if (view && view.editor && typeof view.editor.getType === 'function') {
            return view.editor;
        }
        if (view && view.component && typeof view.component.getType === 'function') {
            return view.component;
        }
        return null;
    }
}
