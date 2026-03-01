import Container from "./Container";
import WorkspaceDocumentEditorUI from "./ui/WorkspaceDocumentEditorUI";
import {WORKSPACE_INTENTS} from "./WorkspaceIntentNames";

function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
}

export default class WorkspaceDocumentEditor extends Container {

    constructor({viewId, mode, tabbedPane} = {}) {
        super();
        this.viewId = typeof viewId === 'string' && viewId.length > 0 ? viewId : 'visual';
        this.mode = typeof mode === 'string' && mode.length > 0 ? mode : this.viewId;
        this.tabbedPane = null;
        this.visualDraft = '';
        this.sourceDraft = '';
        this.draftDirty = false;
        this.errorText = '';
        this.draftContextId = null;
        this.draftSnapshotTime = null;
        this.selectionListener = new SelectionListener(this);
        this.undoRuntimeListener = new UndoRuntimeListener(this);
        this.boundUndoRuntime = null;
        this.setUI(WorkspaceDocumentEditorUI.createUi(this));
        this.setTabbedPane(tabbedPane || null);
    }

    getName() {
        return 'WorkspaceDocumentEditor';
    }

    getType() {
        return this.viewId;
    }

    getMode() {
        return this.mode;
    }

    setTabbedPane(tabbedPane) {
        if (this.tabbedPane === tabbedPane) {
            return;
        }

        this.detachSelectionListener();
        this.bindUndoRuntime(null);
        this.tabbedPane = tabbedPane;
        this.attachSelectionListener();
        this.rebindUndoRuntime();
        this.resetDraftState();
        this.refresh();
    }

    getTabbedPane() {
        return this.tabbedPane;
    }

    dispose() {
        this.setTabbedPane(null);
    }

    transform() {
        if (this.ui && typeof this.ui.render === 'function') {
            this.ui.render(this);
        }
    }

    refresh() {
        this.rebindUndoRuntime();
        this.transform(this);
    }

    getCurrentContextId() {
        let runtime = this.getWorkspaceRuntime();
        return runtime != null && typeof runtime.getActiveContextId === 'function'
            ? runtime.getActiveContextId()
            : null;
    }

    getCurrentContext() {
        let runtime = this.getWorkspaceRuntime();
        let contextId = this.getCurrentContextId();
        if (runtime == null || contextId == null || typeof runtime.getContext !== 'function') {
            return null;
        }
        return runtime.getContext(contextId);
    }

    getCurrentSnapshot() {
        let tabbedPane = this.getTabbedPane();
        return tabbedPane != null && typeof tabbedPane.getCurrentWorkspaceSnapshot === 'function'
            ? tabbedPane.getCurrentWorkspaceSnapshot()
            : null;
    }

    getViewState() {
        let context = this.getCurrentContext();
        if (context == null) {
            this.resetDraftState();
            return null;
        }

        let state = this.ensureCurrentState(context);
        this.syncDraftState(context.id, state);
        return state;
    }

    getHistoryInfo() {
        let tabbedPane = this.getTabbedPane();
        return {
            size: tabbedPane != null && typeof tabbedPane.routeActiveDocument === 'function'
                ? (tabbedPane.routeActiveDocument('undo', 'size') || 0)
                : 0,
            canUndo: tabbedPane != null && typeof tabbedPane.canUndoActiveDocument === 'function'
                ? tabbedPane.canUndoActiveDocument()
                : false,
            canRedo: tabbedPane != null && typeof tabbedPane.canRedoActiveDocument === 'function'
                ? tabbedPane.canRedoActiveDocument()
                : false
        };
    }

    getCurrentDraft() {
        return this.mode === 'source' ? this.sourceDraft : this.visualDraft;
    }

    getErrorText() {
        return this.errorText;
    }

    isDraftDirty() {
        return this.draftDirty;
    }

    updateDraft(value) {
        let text = typeof value === 'string' ? value : '';
        if (this.mode === 'source') {
            this.sourceDraft = text;
            this.errorText = '';
        } else {
            this.visualDraft = text;
        }
        this.draftDirty = true;
    }

    switchView(viewId) {
        if (!this.commitDraftOnSwitch()) {
            return false;
        }

        let tabbedPane = this.getTabbedPane();
        let contextId = this.getCurrentContextId();
        if (tabbedPane == null || contextId == null) {
            return false;
        }

        let sender = typeof tabbedPane.getSender === 'function'
            ? tabbedPane.getSender()
            : null;

        if (sender != null && typeof sender.sendMessage === 'function') {
            sender.sendMessage({
                head: 'job',
                body: {
                    name: WORKSPACE_INTENTS.SET_ACTIVE_VIEW,
                    meta: {
                        contextId: contextId,
                        viewId: viewId
                    },
                    priority: 1
                }
            });
            return true;
        }

        if (typeof tabbedPane.setActiveWorkspaceView === 'function') {
            return tabbedPane.setActiveWorkspaceView(contextId, viewId);
        }

        return false;
    }

    applyDraft() {
        if (this.mode === 'source') {
            return this.applySourceDraft();
        }
        return this.applyVisualDraft();
    }

    undo() {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null || typeof tabbedPane.undoActiveDocument !== 'function') {
            return null;
        }
        let snapshot = tabbedPane.undoActiveDocument();
        this.errorText = '';
        this.draftDirty = false;
        this.refresh();
        return snapshot;
    }

    redo() {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null || typeof tabbedPane.redoActiveDocument !== 'function') {
            return null;
        }
        let snapshot = tabbedPane.redoActiveDocument();
        this.errorText = '';
        this.draftDirty = false;
        this.refresh();
        return snapshot;
    }

    applyVisualDraft() {
        let context = this.getCurrentContext();
        if (context == null) {
            return false;
        }

        let state = this.ensureCurrentState(context);
        state.content = this.visualDraft;
        return this.captureState(state, 'document:visual-save');
    }

    applySourceDraft() {
        let context = this.getCurrentContext();
        if (context == null) {
            return false;
        }

        try {
            let parsed = JSON.parse(this.sourceDraft);
            let state = this.normalizeState(parsed, context);
            this.errorText = '';
            return this.captureState(state, 'document:source-apply');
        } catch (error) {
            this.errorText = String(error.message || error);
            this.refresh();
            return false;
        }
    }

    ensureCurrentState(context) {
        let snapshot = this.getCurrentSnapshot();
        if (snapshot != null && typeof snapshot.getState === 'function') {
            return this.normalizeState(snapshot.getState(), context);
        }

        let initialState = this.createInitialState(context);
        this.captureState(initialState, 'document:init');
        return cloneState(initialState);
    }

    captureState(state, messageKey) {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null || typeof tabbedPane.captureActiveDocumentSnapshot !== 'function') {
            return false;
        }

        let normalized = this.normalizeState(state, this.getCurrentContext());
        let snapshot = tabbedPane.captureActiveDocumentSnapshot({
            state: cloneState(normalized),
            messageKey: messageKey
        });
        if (snapshot == null) {
            return false;
        }

        this.draftDirty = false;
        this.errorText = '';
        this.refresh();
        return true;
    }

    createInitialState(context) {
        let projectData = this.getCurrentProjectData(context);
        let slotPayload = this.getPluginSlotPayload(projectData);
        if (slotPayload != null) {
            let title = this.resolveText(slotPayload.label, this.resolveText(context != null ? context.label : null, 'Palette Item'));
            let pluginName = this.resolveText(slotPayload.pluginName, 'Unknown plugin');
            return {
                kind: 'plugin-slot-resource',
                title: title,
                resourceRef: context != null ? this.resolveNullable(context.resourceRef) : pluginName,
                content: 'Palette item "' + title + '" is open in the workspace.',
                notes: 'Plugin resource: ' + pluginName,
                meta: {
                    origin: 'palette-drop',
                    pluginName: pluginName,
                    label: title,
                    contentType: projectData.dndContentType || null
                }
            };
        }

        let jsonMenuResource = this.getJsonMenuResource(projectData, context);
        if (jsonMenuResource != null) {
            return {
                kind: 'json-menu-resource',
                title: jsonMenuResource.title,
                resourceRef: jsonMenuResource.resourceRef,
                content: 'JSON menu document "' + jsonMenuResource.title + '" is open in the workspace.',
                notes: 'Config resource from JSON menu.',
                meta: {
                    origin: 'json-menu',
                    source: 'json-menu',
                    menuPath: jsonMenuResource.menuPath
                }
            };
        }

        let templateHtmlResource = this.getTemplateHtmlResource(projectData, context);
        if (templateHtmlResource != null) {
            return {
                kind: 'template-html-document',
                title: templateHtmlResource.title,
                resourceRef: templateHtmlResource.resourceRef,
                content: templateHtmlResource.content,
                notes: 'Template HTML workbench document.',
                meta: {
                    origin: 'template-html-workbench',
                    source: 'template-html',
                    templateTitle: templateHtmlResource.title
                }
            };
        }

        return {
            kind: 'workspace-document',
            title: this.resolveText(context != null ? context.label : null, 'Untitled'),
            resourceRef: context != null ? this.resolveNullable(context.resourceRef) : null,
            content: 'Edit this document in Visual view, then switch to Source view.',
            notes: 'This state is stored per workspace context through SnapshotHistoryRuntime.',
            meta: {
                origin: 'workspace'
            }
        };
    }

    normalizeState(state, context) {
        let input = state != null && typeof state === 'object' ? state : {};
        let projectData = this.getCurrentProjectData(context);
        let resourceRef = Object.prototype.hasOwnProperty.call(input, 'resourceRef')
            ? this.resolveNullable(input.resourceRef)
            : context != null
                ? this.resolveNullable(context.resourceRef)
                : null;
        let meta = this.normalizeMeta(
            Object.prototype.hasOwnProperty.call(input, 'meta') ? input.meta : null,
            projectData
        );

        return {
            kind: this.resolveText(input.kind, 'workspace-document'),
            title: this.resolveText(input.title, context != null ? context.label : 'Untitled'),
            resourceRef: resourceRef,
            content: this.resolveText(input.content, ''),
            notes: this.resolveText(input.notes, ''),
            meta: meta
        };
    }

    stringifyState(state) {
        return JSON.stringify(state, null, 2);
    }

    syncDraftState(contextId, state) {
        let snapshot = this.getCurrentSnapshot();
        let snapshotTime = snapshot != null && typeof snapshot.getTime === 'function'
            ? snapshot.getTime()
            : null;
        let contextChanged = this.draftContextId !== contextId;
        let snapshotChanged = this.draftSnapshotTime !== snapshotTime;

        if (contextChanged || snapshotChanged || !this.draftDirty) {
            this.visualDraft = state.content;
            this.sourceDraft = this.stringifyState(state);
            this.draftDirty = false;
            this.errorText = '';
        }

        this.draftContextId = contextId;
        this.draftSnapshotTime = snapshotTime;
    }

    resetDraftState() {
        this.visualDraft = '';
        this.sourceDraft = '';
        this.draftDirty = false;
        this.errorText = '';
        this.draftContextId = null;
        this.draftSnapshotTime = null;
    }

    commitDraftOnSwitch() {
        if (!this.draftDirty) {
            return true;
        }
        return this.applyDraft();
    }

    attachSelectionListener() {
        let model = this.getSelectedModel();
        if (model != null && typeof model.addStateChangedListener === 'function') {
            model.addStateChangedListener(this.selectionListener);
        }
    }

    detachSelectionListener() {
        let model = this.getSelectedModel();
        if (model != null && typeof model.removeStateChangedListener === 'function') {
            model.removeStateChangedListener(this.selectionListener);
        }
    }

    rebindUndoRuntime() {
        let tabbedPane = this.getTabbedPane();
        let runtime = tabbedPane != null && typeof tabbedPane.getEditorUndoRuntime === 'function'
            ? tabbedPane.getEditorUndoRuntime()
            : null;
        this.bindUndoRuntime(runtime);
    }

    bindUndoRuntime(runtime) {
        if (this.boundUndoRuntime === runtime) {
            return;
        }

        if (this.boundUndoRuntime != null && typeof this.boundUndoRuntime.removeChangeListener === 'function') {
            this.boundUndoRuntime.removeChangeListener(this.undoRuntimeListener);
        }

        this.boundUndoRuntime = runtime || null;

        if (this.boundUndoRuntime != null && typeof this.boundUndoRuntime.addChangeListener === 'function') {
            this.boundUndoRuntime.addChangeListener(this.undoRuntimeListener);
        }
    }

    handleUndoRuntimeChanged(event) {
        let contextId = event != null && typeof event.contextId === 'string'
            ? event.contextId
            : null;
        let currentContextId = this.getCurrentContextId();
        if (contextId != null && currentContextId != null && contextId !== currentContextId) {
            return;
        }

        this.errorText = '';
        this.draftDirty = false;
        this.refresh();
    }

    getSelectedModel() {
        let tabbedPane = this.getTabbedPane();
        return tabbedPane != null && typeof tabbedPane.getSelectedModel === 'function'
            ? tabbedPane.getSelectedModel()
            : null;
    }

    getWorkspaceRuntime() {
        let tabbedPane = this.getTabbedPane();
        return tabbedPane != null && typeof tabbedPane.getWorkspaceRuntime === 'function'
            ? tabbedPane.getWorkspaceRuntime()
            : null;
    }

    getCurrentProjectData(context = null) {
        let currentContext = context || this.getCurrentContext();
        if (currentContext == null || currentContext.projectData == null || typeof currentContext.projectData !== 'object') {
            return {};
        }
        return currentContext.projectData;
    }

    getPluginSlotPayload(projectData) {
        if (projectData == null || typeof projectData !== 'object') {
            return null;
        }

        if (projectData.dndContentType !== 'plugin-slot') {
            return null;
        }

        let payload = projectData.dndPayload;
        if (payload == null || typeof payload !== 'object') {
            return null;
        }

        return payload;
    }

    normalizeMeta(meta, projectData) {
        let input = meta != null && typeof meta === 'object' ? meta : {};
        let normalized = {
            origin: this.resolveNullableString(input.origin),
            pluginName: this.resolveNullableString(input.pluginName),
            label: this.resolveNullableString(input.label),
            contentType: this.resolveNullableString(input.contentType),
            source: this.resolveNullableString(input.source),
            menuPath: this.resolveNullableString(input.menuPath)
        };

        if (normalized.contentType == null && projectData != null && typeof projectData.dndContentType === 'string') {
            normalized.contentType = projectData.dndContentType;
        }

        if (normalized.source == null && projectData != null && typeof projectData.source === 'string') {
            normalized.source = projectData.source;
        }

        if (normalized.pluginName == null) {
            let payload = this.getPluginSlotPayload(projectData);
            if (payload != null && typeof payload.pluginName === 'string' && payload.pluginName.length > 0) {
                normalized.pluginName = payload.pluginName;
            }
        }

        if (normalized.label == null) {
            let payload = this.getPluginSlotPayload(projectData);
            if (payload != null && typeof payload.label === 'string' && payload.label.length > 0) {
                normalized.label = payload.label;
            }
        }

        return normalized;
    }

    getJsonMenuResource(projectData, context = null) {
        if (projectData == null || typeof projectData !== 'object') {
            return null;
        }

        if (projectData.source !== 'json-menu') {
            return null;
        }

        let label = this.resolveText(projectData.label, '');
        let resourceRef = this.resolveNullable(projectData.resourceRef);
        return {
            title: label.length > 0
                ? label
                : this.resolveText(context != null ? context.label : null, 'Menu Document'),
            resourceRef: resourceRef,
            menuPath: this.resolveNullableString(projectData.menuPath)
        };
    }

    getTemplateHtmlResource(projectData, context = null) {
        if (projectData == null || typeof projectData !== 'object') {
            return null;
        }

        let documentType = this.resolveText(projectData.documentType, context != null ? context.documentType : null);
        let source = this.resolveText(projectData.source, null);
        if (documentType !== 'template-html' && source !== 'template-html') {
            return null;
        }

        let title = this.resolveText(projectData.templateTitle, this.resolveText(context != null ? context.label : null, 'Template Document'));
        return {
            title: title,
            resourceRef: context != null ? this.resolveNullable(context.resourceRef) : null,
            content: this.resolveText(projectData.html, '<main>\n  <h1>' + title + '</h1>\n</main>')
        };
    }

    resolveText(value, fallback) {
        return typeof value === 'string' ? value : fallback;
    }

    resolveNullable(value) {
        return typeof value === 'undefined' ? null : value;
    }

    resolveNullableString(value) {
        return typeof value === 'string' && value.length > 0 ? value : null;
    }

}

class SelectionListener {

    constructor(editor) {
        this.editor = editor;
    }

    stateChanged() {
        this.editor.rebindUndoRuntime();
        this.editor.refresh();
    }

}

class UndoRuntimeListener {

    constructor(editor) {
        this.editor = editor;
    }

    stateChanged(event) {
        this.editor.handleUndoRuntimeChanged(event);
    }

}
