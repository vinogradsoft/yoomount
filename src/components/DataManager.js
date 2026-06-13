export default class DataManager {

    constructor(factoryManager) {
        this.factory = factoryManager;
        this.dataListeners = new Map();
        this.dataManagers = new Map();
        this.currentDataManager = null;
        this.currentProjectId = null;
    }

    getTimestamp() {
        if (this.currentDataManager == null) {
            return null;
        }
        return this.currentDataManager.getTimestamp();
    }

    createManager(projectId) {
        if (this.dataManagers.has(projectId)) {
            return this.dataManagers.get(projectId);
        }
        let manager = this.factory.createManager(this);
        this.dataManagers.set(projectId, manager);
        return manager;
    }

    switchManager(projectId) {
        if (!this.dataManagers.has(projectId)) {
            this.createManager(projectId);
        }
        this.currentProjectId = projectId;
        this.currentDataManager = this.dataManagers.get(projectId);
        if (this.currentDataManager != null && typeof this.currentDataManager.timestamp === 'function') {
            this.currentDataManager.timestamp();
        }
        return this.currentDataManager;
    }

    removeManager(projectId) {
        if (projectId === this.currentProjectId) {
            this.currentDataManager = null;
            this.currentProjectId = null;
        }
        this.dataManagers.delete(projectId);
    }

    getCurrentProjectId() {
        return this.currentProjectId;
    }

    getCurrentManager() {
        return this.currentDataManager;
    }

    addDataListener(listener) {
        this.dataListeners.set(listener, listener);
    }

    removeDataListener(listener) {
        this.dataListeners.delete(listener);
    }

    getSnapshot(version) {
        if (this.currentDataManager == null) {
            return null;
        }
        return this.currentDataManager.getSnapshot(version);
    }

    addSnapshot(snapshot) {
        if (this.currentDataManager == null) {
            return null;
        }
        return this.currentDataManager.addSnapshot(snapshot);
    }

    popSnapshotsStarting(fromVersion) {
        if (this.currentDataManager == null) {
            return [];
        }
        return this.currentDataManager.popSnapshotsStarting(fromVersion);
    }

    getSnapshotsStarting(fromIdx) {
        if (this.currentDataManager == null) {
            return [];
        }
        return this.currentDataManager.getSnapshotsStarting(fromIdx);
    }

    size() {
        if (this.currentDataManager == null) {
            return 0;
        }
        return this.currentDataManager.size();
    }

    getCurrentSnapshot() {
        if (this.currentDataManager == null || typeof this.currentDataManager.getCurrentSnapshot !== 'function') {
            return null;
        }
        return this.currentDataManager.getCurrentSnapshot();
    }

    canUndo() {
        if (this.currentDataManager == null || typeof this.currentDataManager.canUndo !== 'function') {
            return false;
        }
        return this.currentDataManager.canUndo();
    }

    canRedo() {
        if (this.currentDataManager == null || typeof this.currentDataManager.canRedo !== 'function') {
            return false;
        }
        return this.currentDataManager.canRedo();
    }

    undo() {
        if (this.currentDataManager == null || typeof this.currentDataManager.undo !== 'function') {
            return null;
        }
        return this.currentDataManager.undo();
    }

    redo() {
        if (this.currentDataManager == null || typeof this.currentDataManager.redo !== 'function') {
            return null;
        }
        return this.currentDataManager.redo();
    }

    clear() {
        if (this.currentDataManager == null) {
            return;
        }
        this.currentDataManager.clear();
    }

    clearAllProjects() {
        let dManagers = this.dataManagers;
        this.dataManagers = new Map();
        this.currentDataManager = null;
        this.currentProjectId = null;
        return dManagers;
    }

    fireDataOpiration() {
        let e = new Event(this);
        for (let [key, listener] of this.dataListeners) {
            listener.dataChanged(e);
        }
    }
}
