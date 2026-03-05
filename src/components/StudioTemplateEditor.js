import Container from "./Container";
import StudioTemplateEditorUI from "./ui/StudioTemplateEditorUI";

function cloneValue(value) {
    if (typeof value === "undefined") {
        return undefined;
    }

    if (typeof structuredClone === "function") {
        try {
            return structuredClone(value);
        } catch (error) {
        }
    }

    try {
        return JSON.parse(JSON.stringify(value));
    } catch (error) {
        return value;
    }
}

function normalizeNullableString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

export default class StudioTemplateEditor extends Container {

    constructor({viewId, mode, tabbedPane, canvasViewId = null, sourceViewId = null} = {}) {
        super();
        this.viewId = normalizeNullableString(viewId) || "studio-template-canvas";
        this.mode = normalizeNullableString(mode) || this.viewId;
        this.canvasViewId = normalizeNullableString(canvasViewId) || (this.mode === "source" ? "studio-template-canvas" : this.viewId);
        this.sourceViewId = normalizeNullableString(sourceViewId) || (this.mode === "source" ? this.viewId : "studio-template-source");
        this.tabbedPane = null;
        this.sourceDraft = "";
        this.draftDirty = false;
        this.errorText = "";
        this.draftSessionId = null;
        this.draftRevision = null;
        this.selectionListener = new SelectionListener(this);
        this.runtimeListener = new RuntimeListener(this);
        this.boundRuntime = null;
        this.boundIframe = null;
        this.setUI(StudioTemplateEditorUI.createUi(this));
        this.setTabbedPane(tabbedPane || null);
    }

    getName() {
        return "StudioTemplateEditor";
    }

    getType() {
        return this.viewId;
    }

    getMode() {
        return this.mode;
    }

    getCanvasViewId() {
        return this.canvasViewId;
    }

    getSourceViewId() {
        return this.sourceViewId;
    }

    setTabbedPane(tabbedPane) {
        if (this.tabbedPane === tabbedPane) {
            return;
        }

        this.detachSelectionListener();
        this.bindRuntime(null);
        this.detachCanvasIframe();
        this.tabbedPane = tabbedPane || null;
        this.attachSelectionListener();
        this.rebindRuntime();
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
        if (this.ui != null && typeof this.ui.render === "function") {
            this.ui.render(this);
        }
    }

    refresh() {
        this.rebindRuntime();
        this.transform(this);
    }

    getCurrentContextId() {
        let runtime = this.getWorkspaceRuntime();
        return runtime != null && typeof runtime.getActiveContextId === "function"
            ? runtime.getActiveContextId()
            : null;
    }

    getCurrentContext() {
        let runtime = this.getWorkspaceRuntime();
        let contextId = this.getCurrentContextId();
        if (runtime == null || contextId == null || typeof runtime.getContext !== "function") {
            return null;
        }
        return runtime.getContext(contextId);
    }

    getCurrentSession() {
        let tabbedPane = this.getTabbedPane();
        let sessionManager = tabbedPane != null && typeof tabbedPane.getDocumentSessionManager === "function"
            ? tabbedPane.getDocumentSessionManager()
            : null;
        let contextId = this.getCurrentContextId();
        return sessionManager != null && typeof sessionManager.getSessionByContextId === "function" && contextId != null
            ? sessionManager.getSessionByContextId(contextId)
            : null;
    }

    getSessionRuntime() {
        let tabbedPane = this.getTabbedPane();
        let context = this.getCurrentContext();
        let documentType = context != null ? normalizeNullableString(context.documentType) : null;
        let module = tabbedPane != null && typeof tabbedPane.getDocumentTypeModule === "function" && documentType != null
            ? tabbedPane.getDocumentTypeModule(documentType)
            : null;
        return module != null && typeof module.getSessionRuntimeByContextId === "function" && context != null
            ? module.getSessionRuntimeByContextId(context.id)
            : null;
    }

    getViewState() {
        let runtime = this.getSessionRuntime();
        let context = this.getCurrentContext();
        if (runtime == null || context == null) {
            this.resetDraftState();
            return null;
        }

        let state = runtime.getState();
        this.syncDraftState(runtime, state);
        return {
            kind: state.kind,
            title: state.title,
            resourceRef: state.resourceRef,
            content: state.htmlOriginal,
            notes: this.buildNotes(state),
            meta: {
                source: "studio-template",
                canvasMode: state.canvasMode,
                compileOptions: cloneValue(state.compileOptions),
                previewData: cloneValue(state.previewData),
                annotationsJson: cloneValue(state.annotationsJson),
                selectedNodeId: state.selectedNodeId,
                lastCompile: cloneValue(state.lastCompile),
                lastPreview: cloneValue(state.lastPreview)
            }
        };
    }

    getHistoryInfo() {
        let tabbedPane = this.getTabbedPane();
        return {
            size: tabbedPane != null && typeof tabbedPane.routeActiveDocument === "function"
                ? (tabbedPane.routeActiveDocument("undo", "size") || 0)
                : 0,
            canUndo: tabbedPane != null && typeof tabbedPane.canUndoActiveDocument === "function"
                ? tabbedPane.canUndoActiveDocument()
                : false,
            canRedo: tabbedPane != null && typeof tabbedPane.canRedoActiveDocument === "function"
                ? tabbedPane.canRedoActiveDocument()
                : false
        };
    }

    getCurrentDraft() {
        return this.sourceDraft;
    }

    updateSourceDraft(value) {
        this.sourceDraft = typeof value === "string" ? value : "";
        this.draftDirty = true;
        this.errorText = "";
    }

    isDraftDirty() {
        return this.draftDirty;
    }

    getErrorText() {
        return this.errorText;
    }

    applySourceDraft() {
        let runtime = this.getSessionRuntime();
        if (runtime == null) {
            return false;
        }

        runtime.setSourceHtml(this.sourceDraft);
        this.errorText = "";
        this.draftDirty = false;
        this.refresh();
        return true;
    }

    switchView(viewId) {
        let tabbedPane = this.getTabbedPane();
        let contextId = this.getCurrentContextId();
        let normalizedViewId = normalizeNullableString(viewId);
        if (tabbedPane == null || contextId == null || normalizedViewId == null) {
            return false;
        }

        let sender = typeof tabbedPane.getSender === "function"
            ? tabbedPane.getSender()
            : null;
        if (sender != null && typeof sender.sendMessage === "function") {
            sender.sendMessage({
                head: "job",
                body: {
                    name: "WORKSPACE_SET_ACTIVE_VIEW",
                    meta: {
                        contextId: contextId,
                        viewId: normalizedViewId
                    },
                    priority: 1
                }
            });
            return true;
        }

        return typeof tabbedPane.setActiveWorkspaceView === "function"
            ? tabbedPane.setActiveWorkspaceView(contextId, normalizedViewId)
            : false;
    }

    undo() {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null || typeof tabbedPane.undoActiveDocument !== "function") {
            return null;
        }
        let snapshot = tabbedPane.undoActiveDocument();
        this.errorText = "";
        this.draftDirty = false;
        this.refresh();
        return snapshot;
    }

    redo() {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null || typeof tabbedPane.redoActiveDocument !== "function") {
            return null;
        }
        let snapshot = tabbedPane.redoActiveDocument();
        this.errorText = "";
        this.draftDirty = false;
        this.refresh();
        return snapshot;
    }

    compilePreview() {
        let tabbedPane = this.getTabbedPane();
        return tabbedPane != null && typeof tabbedPane.runActiveDocumentTask === "function"
            ? tabbedPane.runActiveDocumentTask({
                taskType: "studio-template:compile-preview",
                input: {
                    mode: "preview"
                }
            })
            : null;
    }

    setCanvasMode(canvasMode) {
        let tabbedPane = this.getTabbedPane();
        return tabbedPane != null && typeof tabbedPane.executeActiveDocumentCommand === "function"
            ? tabbedPane.executeActiveDocumentCommand({
                type: "studio-template:set-canvas-mode",
                payload: {
                    canvasMode: canvasMode
                }
            })
            : null;
    }

    attachCanvasIframe(iframe) {
        let runtime = this.getSessionRuntime();
        if (runtime == null || !(iframe instanceof HTMLIFrameElement)) {
            return false;
        }

        if (this.boundIframe === iframe) {
            return true;
        }

        this.detachCanvasIframe();
        this.boundIframe = iframe;
        return runtime.attachCanvasHost(iframe);
    }

    detachCanvasIframe() {
        if (this.boundIframe == null) {
            return false;
        }

        let runtime = this.getSessionRuntime();
        if (runtime != null && typeof runtime.detachCanvasHost === "function") {
            runtime.detachCanvasHost(this.boundIframe);
        }

        this.boundIframe = null;
        return true;
    }

    getCanvasHostState() {
        let runtime = this.getSessionRuntime();
        return runtime != null && typeof runtime.getCanvasHostState === "function"
            ? runtime.getCanvasHostState()
            : {
                attached: false,
                hasDocument: false,
                adapterAttached: false,
                hasOverlay: false,
                renderedMode: "source",
                selectedNodeId: null,
                revision: null
            };
    }

    handleRuntimeChanged(event) {
        let session = this.getCurrentSession();
        let sessionId = session != null && typeof session.getSessionId === "function"
            ? session.getSessionId()
            : null;
        if (sessionId == null || event == null || normalizeNullableString(event.sessionId) !== sessionId) {
            return;
        }

        this.errorText = "";
        if (this.mode !== "source") {
            this.draftDirty = false;
        }
        this.refresh();
    }

    buildNotes(state) {
        let compileKeys = Object.keys(state.compileOptions || {}).length;
        let previewKeys = Object.keys(state.previewData || {}).length;
        let annotationsCount = Array.isArray(state.annotationsJson != null ? state.annotationsJson.nodes : null)
            ? state.annotationsJson.nodes.length
            : 0;
        let selectedNodeId = normalizeNullableString(state.selectedNodeId) || "none";
        return "Canvas mode: " + state.canvasMode + ". Compile options: " + compileKeys + ". Preview data: " + previewKeys + ". Annotations: " + annotationsCount + ". Selected node: " + selectedNodeId + ".";
    }

    syncDraftState(runtime, state) {
        let sessionId = runtime != null && typeof runtime.getSessionId === "function"
            ? runtime.getSessionId()
            : null;
        let revision = state != null && Number.isInteger(state.revision) ? state.revision : null;
        let sessionChanged = this.draftSessionId !== sessionId;
        let revisionChanged = this.draftRevision !== revision;

        if (sessionChanged || revisionChanged || !this.draftDirty) {
            this.sourceDraft = state != null && typeof state.htmlOriginal === "string" ? state.htmlOriginal : "";
            this.draftDirty = false;
            this.errorText = "";
        }

        this.draftSessionId = sessionId;
        this.draftRevision = revision;
    }

    resetDraftState() {
        this.sourceDraft = "";
        this.draftDirty = false;
        this.errorText = "";
        this.draftSessionId = null;
        this.draftRevision = null;
    }

    attachSelectionListener() {
        let model = this.getSelectedModel();
        if (model != null && typeof model.addStateChangedListener === "function") {
            model.addStateChangedListener(this.selectionListener);
        }
    }

    detachSelectionListener() {
        let model = this.getSelectedModel();
        if (model != null && typeof model.removeStateChangedListener === "function") {
            model.removeStateChangedListener(this.selectionListener);
        }
    }

    rebindRuntime() {
        this.bindRuntime(this.getSessionRuntime());
    }

    bindRuntime(runtime) {
        if (this.boundRuntime === runtime) {
            return;
        }

        if (this.boundRuntime != null && typeof this.boundRuntime.removeChangeListener === "function") {
            this.boundRuntime.removeChangeListener(this.runtimeListener);
        }

        this.boundRuntime = runtime || null;

        if (this.boundRuntime != null && typeof this.boundRuntime.addChangeListener === "function") {
            this.boundRuntime.addChangeListener(this.runtimeListener);
        }
    }

    getSelectedModel() {
        let tabbedPane = this.getTabbedPane();
        return tabbedPane != null && typeof tabbedPane.getSelectedModel === "function"
            ? tabbedPane.getSelectedModel()
            : null;
    }

    getWorkspaceRuntime() {
        let tabbedPane = this.getTabbedPane();
        return tabbedPane != null && typeof tabbedPane.getWorkspaceRuntime === "function"
            ? tabbedPane.getWorkspaceRuntime()
            : null;
    }
}

class SelectionListener {

    constructor(editor) {
        this.editor = editor;
    }

    stateChanged() {
        this.editor.rebindRuntime();
        this.editor.refresh();
    }
}

class RuntimeListener {

    constructor(editor) {
        this.editor = editor;
    }

    stateChanged(event) {
        this.editor.handleRuntimeChanged(event);
    }
}
