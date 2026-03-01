import Snapshot from "./Snapshot";

export default class SnapshotHistoryRuntime {

    constructor(dataManager = null) {
        this.dataManager = dataManager;
    }

    setDataManager(dataManager) {
        this.dataManager = dataManager;
    }

    getDataManager() {
        return this.dataManager;
    }

    getCurrentContextId() {
        if (this.dataManager == null || typeof this.dataManager.getCurrentProjectId !== 'function') {
            return null;
        }
        return this.dataManager.getCurrentProjectId();
    }

    openContext(contextId) {
        if (!this.isReady() || typeof contextId !== 'string' || contextId.length < 1) {
            return false;
        }
        this.dataManager.createManager(contextId);
        this.dataManager.switchManager(contextId);
        return true;
    }

    selectContext(contextId) {
        if (!this.isReady() || typeof contextId !== 'string' || contextId.length < 1) {
            return false;
        }
        this.dataManager.switchManager(contextId);
        return true;
    }

    closeContext(contextId) {
        if (!this.isReady() || typeof contextId !== 'string' || contextId.length < 1) {
            return false;
        }
        this.dataManager.removeManager(contextId);
        return true;
    }

    capture(state, messageKey = null, time = Date.now()) {
        if (!this.hasCurrentManager()) {
            return null;
        }

        let snapshot = new Snapshot(time, state, messageKey);
        this.dataManager.addSnapshot(snapshot);
        return snapshot;
    }

    captureOf(contextId, state, messageKey = null, time = Date.now()) {
        return this.withContext(contextId, () => this.capture(state, messageKey, time));
    }

    getCurrentSnapshot() {
        if (!this.hasCurrentManager()) {
            return null;
        }
        return this.dataManager.getCurrentSnapshot();
    }

    getCurrentSnapshotOf(contextId) {
        return this.withContext(contextId, () => this.getCurrentSnapshot());
    }

    canUndo() {
        if (!this.hasCurrentManager()) {
            return false;
        }
        return this.dataManager.canUndo();
    }

    canUndoOf(contextId) {
        return this.withContext(contextId, () => this.canUndo());
    }

    canRedo() {
        if (!this.hasCurrentManager()) {
            return false;
        }
        return this.dataManager.canRedo();
    }

    canRedoOf(contextId) {
        return this.withContext(contextId, () => this.canRedo());
    }

    undo() {
        if (!this.hasCurrentManager()) {
            return null;
        }
        return this.dataManager.undo();
    }

    undoOf(contextId) {
        return this.withContext(contextId, () => this.undo());
    }

    redo() {
        if (!this.hasCurrentManager()) {
            return null;
        }
        return this.dataManager.redo();
    }

    redoOf(contextId) {
        return this.withContext(contextId, () => this.redo());
    }

    size() {
        if (!this.hasCurrentManager()) {
            return 0;
        }
        return this.dataManager.size();
    }

    sizeOf(contextId) {
        return this.withContext(contextId, () => this.size());
    }

    isReady() {
        return this.dataManager != null;
    }

    hasCurrentManager() {
        return this.isReady() && this.dataManager.getCurrentManager() != null;
    }

    withContext(contextId, handler) {
        if (!this.isReady() || typeof handler !== 'function' || typeof contextId !== 'string' || contextId.length < 1) {
            return null;
        }

        let previousContextId = this.getCurrentContextId();
        this.dataManager.switchManager(contextId);

        try {
            return handler();
        } finally {
            if (typeof previousContextId === 'string' && previousContextId.length > 0 && previousContextId !== contextId) {
                this.dataManager.switchManager(previousContextId);
            }
        }
    }
}
