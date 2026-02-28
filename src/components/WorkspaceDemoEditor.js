import Container from "./Container";
import WorkspaceDemoEditorUI from "./ui/WorkspaceDemoEditorUI";
import {WORKSPACE_INTENTS} from "./WorkspaceIntentNames";

function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
}

export default class WorkspaceDemoEditor extends Container {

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
        this.setUI(WorkspaceDemoEditorUI.createUi(this));
        this.setTabbedPane(tabbedPane || null);
    }

    getName() {
        return 'WorkspaceDemoEditor';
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
        this.tabbedPane = tabbedPane;
        this.attachSelectionListener();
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
        let history = tabbedPane != null && typeof tabbedPane.getSnapshotHistoryRuntime === 'function'
            ? tabbedPane.getSnapshotHistoryRuntime()
            : null;
        return {
            size: history != null && typeof history.size === 'function' ? history.size() : 0,
            canUndo: tabbedPane != null && typeof tabbedPane.canUndoWorkspaceSnapshot === 'function'
                ? tabbedPane.canUndoWorkspaceSnapshot()
                : false,
            canRedo: tabbedPane != null && typeof tabbedPane.canRedoWorkspaceSnapshot === 'function'
                ? tabbedPane.canRedoWorkspaceSnapshot()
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
        if (tabbedPane == null || typeof tabbedPane.undoWorkspaceSnapshot !== 'function') {
            return null;
        }
        let snapshot = tabbedPane.undoWorkspaceSnapshot();
        this.errorText = '';
        this.draftDirty = false;
        this.refresh();
        return snapshot;
    }

    redo() {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null || typeof tabbedPane.redoWorkspaceSnapshot !== 'function') {
            return null;
        }
        let snapshot = tabbedPane.redoWorkspaceSnapshot();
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
        return this.captureState(state, 'demo:visual-save');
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
            return this.captureState(state, 'demo:source-apply');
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
        this.captureState(initialState, 'demo:init');
        return cloneState(initialState);
    }

    captureState(state, messageKey) {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null || typeof tabbedPane.captureWorkspaceSnapshot !== 'function') {
            return false;
        }

        let normalized = this.normalizeState(state, this.getCurrentContext());
        let snapshot = tabbedPane.captureWorkspaceSnapshot(cloneState(normalized), messageKey);
        if (snapshot == null) {
            return false;
        }

        this.draftDirty = false;
        this.errorText = '';
        this.refresh();
        return true;
    }

    createInitialState(context) {
        return {
            kind: 'demo-document',
            title: this.resolveText(context != null ? context.label : null, 'Untitled'),
            resourceRef: context != null ? this.resolveNullable(context.resourceRef) : null,
            content: 'Edit this document in Visual view, then switch to Source view.',
            notes: 'This state is stored per workspace context through SnapshotHistoryRuntime.'
        };
    }

    normalizeState(state, context) {
        let input = state != null && typeof state === 'object' ? state : {};
        let resourceRef = Object.prototype.hasOwnProperty.call(input, 'resourceRef')
            ? this.resolveNullable(input.resourceRef)
            : context != null
                ? this.resolveNullable(context.resourceRef)
                : null;

        return {
            kind: this.resolveText(input.kind, 'demo-document'),
            title: this.resolveText(input.title, context != null ? context.label : 'Untitled'),
            resourceRef: resourceRef,
            content: this.resolveText(input.content, ''),
            notes: this.resolveText(input.notes, '')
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

    resolveText(value, fallback) {
        return typeof value === 'string' ? value : fallback;
    }

    resolveNullable(value) {
        return typeof value === 'undefined' ? null : value;
    }

}

class SelectionListener {

    constructor(editor) {
        this.editor = editor;
    }

    stateChanged() {
        this.editor.refresh();
    }

}
