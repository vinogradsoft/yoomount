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

    getCurrentSnapshot() {
        if (!this.hasCurrentManager()) {
            return null;
        }
        return this.dataManager.getCurrentSnapshot();
    }

    canUndo() {
        if (!this.hasCurrentManager()) {
            return false;
        }
        return this.dataManager.canUndo();
    }

    canRedo() {
        if (!this.hasCurrentManager()) {
            return false;
        }
        return this.dataManager.canRedo();
    }

    undo() {
        if (!this.hasCurrentManager()) {
            return null;
        }
        return this.dataManager.undo();
    }

    redo() {
        if (!this.hasCurrentManager()) {
            return null;
        }
        return this.dataManager.redo();
    }

    size() {
        if (!this.hasCurrentManager()) {
            return 0;
        }
        return this.dataManager.size();
    }

    isReady() {
        return this.dataManager != null;
    }

    hasCurrentManager() {
        return this.isReady() && this.dataManager.getCurrentManager() != null;
    }
}
