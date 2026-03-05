import {EditorCore} from "../../../studio/editor/core/editor_core.js";
import {DomEditorAdapter} from "../../../studio/editor/dom/dom_editor_adapter.js";
import {MockEditorApi} from "../../../studio/editor/api/mock_editor_api.js";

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

function normalizeObject(value) {
    return value != null && typeof value === "object" ? cloneValue(value) : {};
}

function createAnnotationsDocument(documentId, annotationsJson) {
    if (annotationsJson != null && typeof annotationsJson === "object" && Number.isInteger(annotationsJson.version)) {
        return cloneValue(annotationsJson);
    }

    if (annotationsJson != null && typeof annotationsJson === "object" && Array.isArray(annotationsJson.regions)) {
        return {
            version: 1,
            document_id: typeof documentId === "string" ? documentId : "",
            nodes: annotationsJson.regions.map((region, index) => {
                let id = normalizeNullableString(region != null ? region.id : null) || ("region-" + String(index + 1));
                let selector = normalizeNullableString(region != null ? region.selector : null);
                return {
                    node_id: id,
                    component: {
                        type: "region",
                        id: id,
                        name: id
                    },
                    dom_hint: selector != null
                        ? {
                            selector: selector
                        }
                        : undefined
                };
            })
        };
    }

    return {
        version: 1,
        document_id: typeof documentId === "string" ? documentId : "",
        nodes: []
    };
}

function normalizeDocumentState(session, source = {}) {
    let documentData = source.documentData != null && typeof source.documentData === "object"
        ? source.documentData
        : {};
    let meta = source.meta != null && typeof source.meta === "object"
        ? source.meta
        : {};
    let title = normalizeNullableString(documentData.title) || (session != null && typeof session.getTitle === "function" ? session.getTitle() : "Studio Template");
    let resourceRef = normalizeNullableString(documentData.resourceRef) || (session != null && typeof session.getResourceRef === "function" ? session.getResourceRef() : null);
    let sessionId = session != null && typeof session.getSessionId === "function"
        ? session.getSessionId()
        : null;

    return {
        kind: "studio-template-document",
        title: title,
        resourceRef: resourceRef,
        htmlOriginal: typeof documentData.htmlOriginal === "string"
            ? documentData.htmlOriginal
            : (typeof documentData.html === "string" ? documentData.html : "<main>\n  <section>Studio Template</section>\n</main>"),
        compileOptions: normalizeObject(documentData.compileOptions != null ? documentData.compileOptions : meta.compileOptions),
        previewData: normalizeObject(documentData.previewData != null ? documentData.previewData : meta.previewData),
        annotationsJson: createAnnotationsDocument(sessionId, documentData.annotationsJson != null ? documentData.annotationsJson : meta.annotationsJson),
        canvasMode: normalizeNullableString(documentData.canvasMode) || normalizeNullableString(meta.canvasMode) || "annotate",
        selectedNodeId: normalizeNullableString(documentData.selectedNodeId) || normalizeNullableString(meta.selectedNodeId),
        lastCompile: documentData.lastCompile != null && typeof documentData.lastCompile === "object"
            ? cloneValue(documentData.lastCompile)
            : null,
        lastPreview: documentData.lastPreview != null && typeof documentData.lastPreview === "object"
            ? cloneValue(documentData.lastPreview)
            : null,
        revision: Number.isInteger(documentData.revision) ? documentData.revision : 0,
        updatedAt: normalizeNullableString(documentData.updatedAt) || new Date().toISOString()
    };
}

function buildSnapshot(state, messageKey) {
    let snapshotState = cloneValue(state);
    let time = Date.now();
    return {
        state: snapshotState,
        messageKey: normalizeNullableString(messageKey) || "studio-template:update",
        time: time,
        getState() {
            return cloneValue(snapshotState);
        },
        getTime() {
            return time;
        }
    };
}

export default class StudioTemplateSessionRuntime {

    constructor({
        session = null,
        sessionManager = null,
        eventLogRuntime = null,
        apiFactory = null
    } = {}) {
        this.sessionId = null;
        this.sessionManager = sessionManager || null;
        this.eventLogRuntime = eventLogRuntime || null;
        this.apiFactory = typeof apiFactory === "function" ? apiFactory : null;
        this.listeners = [];
        this.history = [];
        this.cursor = -1;
        this.session = null;
        this.core = null;
        this.api = null;
        this.domAdapter = null;
        this.iframe = null;
        this.lastRenderedHtml = null;
        this.lastRenderedMode = null;
        this.syncingCore = false;
        this.boundCoreStateChanged = this.handleCoreStateChanged.bind(this);
        this.boundCanvasFrameLoad = this.handleCanvasFrameLoad.bind(this);
        this.state = normalizeDocumentState(session, {});

        if (session != null) {
            this.syncFromSession(session, {
                preserveHistory: false
            });
        } else {
            this.sessionId = null;
            this.api = this.createApi();
            this.createCoreFromState();
            this.pushHistory(this.state, "studio-template:init");
            this.persistSession();
        }
    }

    setSessionManager(sessionManager) {
        this.sessionManager = sessionManager || null;
    }

    getSessionManager() {
        return this.sessionManager;
    }

    getSessionId() {
        return this.sessionId;
    }

    getState() {
        return cloneValue(this.state);
    }

    describe() {
        let state = this.getState();
        return {
            sessionId: this.getSessionId(),
            kind: state.kind,
            title: state.title,
            resourceRef: state.resourceRef,
            canvasMode: state.canvasMode,
            compileOptions: cloneValue(state.compileOptions),
            previewData: cloneValue(state.previewData),
            annotationsJson: cloneValue(state.annotationsJson),
            selectedNodeId: state.selectedNodeId,
            revision: state.revision,
            lastCompile: cloneValue(state.lastCompile),
            lastPreview: cloneValue(state.lastPreview)
        };
    }

    addChangeListener(listener) {
        if (listener == null || this.listeners.indexOf(listener) !== -1) {
            return false;
        }
        this.listeners.push(listener);
        return true;
    }

    removeChangeListener(listener) {
        let index = this.listeners.indexOf(listener);
        if (index === -1) {
            return false;
        }
        this.listeners.splice(index, 1);
        return true;
    }

    syncFromSession(session, {preserveHistory = true} = {}) {
        this.session = session || null;
        this.sessionId = session != null && typeof session.getSessionId === "function"
            ? session.getSessionId()
            : null;
        this.api = this.createApi();

        let nextState = normalizeDocumentState(session, {
            documentData: session != null && typeof session.getDocumentData === "function" ? session.getDocumentData() : null,
            meta: session != null && typeof session.getMeta === "function" ? session.getMeta() : null
        });

        this.state = nextState;
        this.createCoreFromState();

        if (!preserveHistory || this.history.length === 0) {
            this.history = [];
            this.cursor = -1;
            this.pushHistory(this.state, "studio-template:init");
        } else {
            this.replaceCurrentSnapshot(this.state);
        }

        this.persistSession();
        this.emitChange("session-sync");
        this.refreshCanvasHost();
        return this.describe();
    }

    dispose() {
        this.detachCanvasHost();
        this.disposeCore();
        this.listeners = [];
    }

    getCurrentSnapshot() {
        if (this.cursor < 0 || this.cursor >= this.history.length) {
            return null;
        }
        let snapshot = this.history[this.cursor];
        return buildSnapshot(snapshot.state, snapshot.messageKey);
    }

    size() {
        return this.history.length;
    }

    canUndo() {
        return this.cursor > 0;
    }

    canRedo() {
        return this.cursor >= 0 && this.cursor < this.history.length - 1;
    }

    capture(input = null) {
        if (input != null && typeof input === "object" && input.state != null && typeof input.state === "object") {
            let nextState = this.normalizeCapturedState(input.state);
            return this.commitState(nextState, normalizeNullableString(input.messageKey) || "studio-template:capture");
        }
        return this.getCurrentSnapshot();
    }

    undo() {
        if (!this.canUndo()) {
            return this.getCurrentSnapshot();
        }

        this.cursor -= 1;
        this.restoreSnapshot(this.history[this.cursor], "undo");
        return this.getCurrentSnapshot();
    }

    redo() {
        if (!this.canRedo()) {
            return this.getCurrentSnapshot();
        }

        this.cursor += 1;
        this.restoreSnapshot(this.history[this.cursor], "redo");
        return this.getCurrentSnapshot();
    }

    setSourceHtml(htmlOriginal, messageKey = "studio-template:source-apply") {
        let nextState = Object.assign({}, this.state, {
            htmlOriginal: typeof htmlOriginal === "string" ? htmlOriginal : "",
            revision: this.state.revision + 1,
            updatedAt: new Date().toISOString()
        });
        nextState.lastCompile = null;
        nextState.lastPreview = null;
        return this.commitState(nextState, messageKey);
    }

    setCompileOptions(compileOptions, messageKey = "studio-template:set-compile-options") {
        let nextState = Object.assign({}, this.state, {
            compileOptions: normalizeObject(compileOptions),
            revision: this.state.revision + 1,
            updatedAt: new Date().toISOString()
        });
        return this.commitState(nextState, messageKey, {
            refreshCanvas: false
        });
    }

    setPreviewData(previewData, messageKey = "studio-template:set-preview-data") {
        let nextState = Object.assign({}, this.state, {
            previewData: normalizeObject(previewData),
            revision: this.state.revision + 1,
            updatedAt: new Date().toISOString()
        });
        return this.commitState(nextState, messageKey, {
            refreshCanvas: false
        });
    }

    setAnnotationsJson(annotationsJson, messageKey = "studio-template:set-annotations-json") {
        let nextState = Object.assign({}, this.state, {
            annotationsJson: createAnnotationsDocument(this.getSessionId(), annotationsJson),
            selectedNodeId: null,
            revision: this.state.revision + 1,
            updatedAt: new Date().toISOString()
        });
        return this.commitState(nextState, messageKey, {
            recreateCore: true
        });
    }

    setCanvasMode(canvasMode, messageKey = "studio-template:set-canvas-mode") {
        let nextState = Object.assign({}, this.state, {
            canvasMode: normalizeNullableString(canvasMode) || "annotate",
            revision: this.state.revision + 1,
            updatedAt: new Date().toISOString()
        });
        return this.commitState(nextState, messageKey);
    }

    attachCanvasHost(iframe) {
        if (!(iframe instanceof HTMLIFrameElement)) {
            return false;
        }

        if (this.iframe === iframe) {
            this.refreshCanvasHost();
            return true;
        }

        this.detachCanvasHost();
        this.iframe = iframe;
        this.iframe.addEventListener("load", this.boundCanvasFrameLoad);
        this.refreshCanvasHost();
        return true;
    }

    detachCanvasHost(iframe = null) {
        if (iframe != null && this.iframe !== iframe) {
            return false;
        }

        if (this.iframe != null) {
            this.iframe.removeEventListener("load", this.boundCanvasFrameLoad);
        }
        this.disposeDomAdapter();
        this.iframe = null;
        this.lastRenderedHtml = null;
        this.lastRenderedMode = null;
        return true;
    }

    getCanvasHostState() {
        let documentReady = this.resolveIframeDocument() != null;
        return {
            attached: this.iframe != null,
            hasDocument: documentReady,
            adapterAttached: this.domAdapter != null,
            hasOverlay: this.domAdapter != null && this.domAdapter.overlay != null,
            renderedMode: this.resolveRenderedCanvasMode(),
            selectedNodeId: normalizeNullableString(this.state.selectedNodeId),
            revision: this.state.revision
        };
    }

    async compilePreview(input = {}) {
        let compileOptions = Object.assign({}, normalizeObject(this.state.compileOptions), normalizeObject(input.options));
        let compileResult = await this.api.compile({
            html_original: this.state.htmlOriginal,
            annotations_json: JSON.stringify(this.state.annotationsJson),
            options: compileOptions
        });
        let previewResult = await this.api.preview({
            compiled_hash: compileResult.compiled_hash,
            data: this.state.previewData
        });

        let nextState = Object.assign({}, this.state, {
            lastCompile: cloneValue(compileResult),
            lastPreview: cloneValue(previewResult),
            revision: this.state.revision + 1,
            updatedAt: new Date().toISOString()
        });
        this.commitState(nextState, "studio-template:compile-preview", {
            recordHistory: false
        });

        return {
            sessionId: this.getSessionId(),
            documentType: "studio-template",
            resourceRef: this.state.resourceRef,
            title: this.state.title,
            canvasMode: this.state.canvasMode,
            compileOptions: cloneValue(this.state.compileOptions),
            previewData: cloneValue(this.state.previewData),
            annotationsJson: cloneValue(this.state.annotationsJson),
            compileResult: cloneValue(compileResult),
            previewResult: cloneValue(previewResult),
            compiledFragment: previewResult != null && typeof previewResult.html_rendered === "string"
                ? previewResult.html_rendered
                : ""
        };
    }

    handleCoreStateChanged() {
        if (this.syncingCore || this.core == null) {
            return;
        }

        let editorState = this.core.getState();
        let selectedNodeId = editorState != null && editorState.selection != null
            ? normalizeNullableString(editorState.selection.node_id)
            : null;
        let nextAnnotations = createAnnotationsDocument(this.getSessionId(), JSON.parse(this.core.serializeAnnotations()));
        let changed = JSON.stringify(nextAnnotations) !== JSON.stringify(this.state.annotationsJson)
            || selectedNodeId !== this.state.selectedNodeId;

        if (!changed) {
            return;
        }

        this.state = Object.assign({}, this.state, {
            annotationsJson: nextAnnotations,
            selectedNodeId: selectedNodeId,
            updatedAt: new Date().toISOString()
        });
        this.persistSession();
        this.emitEventLog("studio-template:selection-sync", {
            selectedNodeId: selectedNodeId
        });
        this.emitChange("core-state");
    }

    createApi() {
        return this.apiFactory != null
            ? this.apiFactory({
                sessionId: this.getSessionId(),
                session: this.session
            })
            : new MockEditorApi();
    }

    commitState(nextState, messageKey, {recreateCore = false, refreshCanvas = true, recordHistory = true} = {}) {
        this.state = this.normalizeCapturedState(nextState);
        if (recordHistory) {
            this.pushHistory(this.state, messageKey);
        } else {
            this.replaceCurrentSnapshot(this.state);
        }
        if (recreateCore) {
            this.createCoreFromState();
        }
        this.persistSession();
        this.emitEventLog(messageKey, {
            revision: this.state.revision,
            canvasMode: this.state.canvasMode
        });
        this.emitChange(messageKey);
        if (refreshCanvas) {
            this.refreshCanvasHost();
        }
        return this.describe();
    }

    normalizeCapturedState(state) {
        let nextState = state != null && typeof state === "object" ? cloneValue(state) : {};
        let hasLastCompile = Object.prototype.hasOwnProperty.call(nextState, "lastCompile");
        let hasLastPreview = Object.prototype.hasOwnProperty.call(nextState, "lastPreview");
        let hasSelectedNodeId = Object.prototype.hasOwnProperty.call(nextState, "selectedNodeId");
        return {
            kind: "studio-template-document",
            title: normalizeNullableString(nextState.title) || this.state.title,
            resourceRef: normalizeNullableString(nextState.resourceRef) || this.state.resourceRef,
            htmlOriginal: typeof nextState.htmlOriginal === "string" ? nextState.htmlOriginal : (typeof nextState.content === "string" ? nextState.content : this.state.htmlOriginal),
            compileOptions: normalizeObject(nextState.compileOptions != null ? nextState.compileOptions : this.state.compileOptions),
            previewData: normalizeObject(nextState.previewData != null ? nextState.previewData : this.state.previewData),
            annotationsJson: createAnnotationsDocument(this.getSessionId(), nextState.annotationsJson != null ? nextState.annotationsJson : this.state.annotationsJson),
            canvasMode: normalizeNullableString(nextState.canvasMode) || this.state.canvasMode,
            selectedNodeId: hasSelectedNodeId ? normalizeNullableString(nextState.selectedNodeId) : this.state.selectedNodeId,
            lastCompile: hasLastCompile ? cloneValue(nextState.lastCompile) : cloneValue(this.state.lastCompile),
            lastPreview: hasLastPreview ? cloneValue(nextState.lastPreview) : cloneValue(this.state.lastPreview),
            revision: Number.isInteger(nextState.revision) ? nextState.revision : this.state.revision,
            updatedAt: normalizeNullableString(nextState.updatedAt) || new Date().toISOString()
        };
    }

    pushHistory(state, messageKey) {
        if (this.cursor < this.history.length - 1) {
            this.history = this.history.slice(0, this.cursor + 1);
        }

        this.history.push({
            state: cloneValue(state),
            messageKey: normalizeNullableString(messageKey) || "studio-template:update",
            time: Date.now()
        });
        this.cursor = this.history.length - 1;
    }

    replaceCurrentSnapshot(state) {
        if (this.cursor < 0 || this.cursor >= this.history.length) {
            this.pushHistory(state, "studio-template:update");
            return;
        }

        let current = this.history[this.cursor];
        current.state = cloneValue(state);
        current.time = Date.now();
    }

    restoreSnapshot(snapshot, eventName) {
        this.state = this.normalizeCapturedState(snapshot.state);
        this.createCoreFromState();
        this.persistSession();
        this.emitEventLog("studio-template:" + eventName, {
            revision: this.state.revision
        });
        this.emitChange(eventName);
        this.refreshCanvasHost();
    }

    createCoreFromState() {
        this.disposeCore();
        this.core = new EditorCore({
            document_id: this.getSessionId() || ""
        });
        this.core.on("state:changed", this.boundCoreStateChanged);
        this.syncingCore = true;
        try {
            this.core.loadAnnotations(this.state.annotationsJson);
            if (this.state.selectedNodeId != null) {
                this.core.selectNode(this.state.selectedNodeId);
            }
        } finally {
            this.syncingCore = false;
        }
        this.refreshCanvasHost();
    }

    disposeCore() {
        this.disposeDomAdapter();
        if (this.core != null && typeof this.core.off === "function") {
            this.core.off("state:changed", this.boundCoreStateChanged);
        }
        this.core = null;
    }

    refreshCanvasHost() {
        if (this.iframe == null) {
            return;
        }

        if (this.iframe.isConnected !== true) {
            this.detachCanvasHost(this.iframe);
            return;
        }

        let renderedMode = this.resolveRenderedCanvasMode();
        let html = renderedMode === "preview"
            ? this.resolvePreviewHtml()
            : this.state.htmlOriginal;

        let htmlChanged = this.lastRenderedHtml !== html;
        let modeChanged = this.lastRenderedMode !== renderedMode;
        if (htmlChanged || modeChanged) {
            this.lastRenderedHtml = html;
            this.lastRenderedMode = renderedMode;
            if ("srcdoc" in this.iframe) {
                this.iframe.srcdoc = html;
            } else {
                let document = this.iframe.contentDocument;
                if (document != null) {
                    document.open();
                    document.write(html);
                    document.close();
                }
            }
        }

        if (renderedMode === "preview") {
            this.disposeDomAdapter();
        } else {
            this.tryAttachDomAdapter();
        }
    }

    handleCanvasFrameLoad() {
        if (this.iframe == null) {
            return;
        }

        let renderedMode = this.resolveRenderedCanvasMode();
        if (renderedMode === "preview") {
            this.disposeDomAdapter();
            return;
        }

        this.tryAttachDomAdapter();
    }

    tryAttachDomAdapter() {
        if (this.iframe == null || this.core == null) {
            return;
        }

        if (this.iframe.isConnected !== true) {
            this.detachCanvasHost(this.iframe);
            return;
        }

        if (this.resolveIframeDocument() == null) {
            return;
        }

        this.attachDomAdapter();
    }

    attachDomAdapter() {
        if (this.iframe == null || this.core == null) {
            return;
        }

        this.disposeDomAdapter();
        try {
            this.domAdapter = new DomEditorAdapter({
                core: this.core,
                iframe: this.iframe
            });
        } catch (error) {
            this.domAdapter = null;
            this.emitEventLog("studio-template:canvas-host-unavailable", {
                reason: String(error != null && error.message != null ? error.message : error)
            });
        }
    }

    disposeDomAdapter() {
        if (this.domAdapter != null && typeof this.domAdapter.dispose === "function") {
            this.domAdapter.dispose();
        }
        this.domAdapter = null;
    }

    resolveRenderedCanvasMode() {
        if (this.state.canvasMode === "preview" && this.state.lastPreview != null && typeof this.state.lastPreview.html_rendered === "string") {
            return "preview";
        }
        return "source";
    }

    resolvePreviewHtml() {
        if (this.state.lastPreview != null && typeof this.state.lastPreview.html_rendered === "string" && this.state.lastPreview.html_rendered.length > 0) {
            return this.state.lastPreview.html_rendered;
        }
        return this.state.htmlOriginal;
    }

    resolveIframeDocument() {
        if (this.iframe == null) {
            return null;
        }

        try {
            return this.iframe.contentDocument;
        } catch (error) {
            return null;
        }
    }

    persistSession() {
        let sessionManager = this.getSessionManager();
        let sessionId = this.getSessionId();
        if (sessionManager == null || sessionId == null) {
            return;
        }

        let currentSession = sessionManager.getSession(sessionId);
        let currentMeta = currentSession != null && typeof currentSession.getMeta === "function" && currentSession.getMeta() != null
            ? currentSession.getMeta()
            : {};

        sessionManager.updateSession({
            sessionId: sessionId,
            title: this.state.title,
            resourceRef: this.state.resourceRef,
            documentData: {
                kind: this.state.kind,
                title: this.state.title,
                resourceRef: this.state.resourceRef,
                htmlOriginal: this.state.htmlOriginal,
                compileOptions: cloneValue(this.state.compileOptions),
                previewData: cloneValue(this.state.previewData),
                annotationsJson: cloneValue(this.state.annotationsJson),
                canvasMode: this.state.canvasMode,
                selectedNodeId: this.state.selectedNodeId,
                lastCompile: cloneValue(this.state.lastCompile),
                lastPreview: cloneValue(this.state.lastPreview),
                revision: this.state.revision,
                updatedAt: this.state.updatedAt
            },
            meta: Object.assign({}, currentMeta, {
                compileOptions: cloneValue(this.state.compileOptions),
                previewData: cloneValue(this.state.previewData),
                annotationsJson: cloneValue(this.state.annotationsJson),
                canvasMode: this.state.canvasMode,
                selectedNodeId: this.state.selectedNodeId
            })
        });
    }

    emitChange(type) {
        let event = {
            type: type,
            sessionId: this.getSessionId(),
            revision: this.state.revision,
            canvasMode: this.state.canvasMode,
            selectedNodeId: this.state.selectedNodeId
        };

        for (let i = 0; i < this.listeners.length; i++) {
            let listener = this.listeners[i];
            if (listener != null && typeof listener.stateChanged === "function") {
                listener.stateChanged(event);
            }
        }
    }

    emitEventLog(type, payload = null) {
        if (this.eventLogRuntime == null || typeof this.eventLogRuntime.append !== "function") {
            return;
        }

        this.eventLogRuntime.append({
            type: type,
            sessionId: this.getSessionId(),
            payload: cloneValue(payload),
            at: new Date().toISOString()
        });
    }
}
