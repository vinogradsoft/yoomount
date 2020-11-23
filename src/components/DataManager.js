

export default class DataManager {

    constructor(factoryManager) {
        this.factory = factoryManager;
        this.dataListeners = new Map();
        this.dataManagers = new Map();
        this.currentDataManager;
        this.currentProjectId;
    }

    getTimestamp() {
        this.currentDataManager.getTimestamp();
    }

    createManager(projectid) {
        let manager = this.factory.createManager(this);
        this.dataManagers.set(projectid, manager);
    }

    switchManager(projectId) {
        this.currentProjectId = projectId;
        this.currentDataManager.timestamp();
        this.currentDataManager = this.dataManagers.get(projectId);
    }

    removeManager(projectid) {
        if (projectid === this.currentProjectId) {
            this.currentDataManager = null;
        }
        this.dataManagers.delete(projectid);
    }

    addDataListener(l) {
        this.dataListeners.set(l, l);
    }

    removeDataListener(l) {
        this.dataListeners.delete(l);
    }

    getSnapshot(version) {
        return this.currentDataManager.getSnapshot(version);
    }

    addSnapshot(snapshot) {
        this.currentDataManager.addSnapshot(snapshot);
    }

    popSnapshotsStarting(fromVersion) {
        this.currentDataManager.popSnapshotsStarting(fromVersion);
    }

    getSnapshotsStarting(fromIdx) {
        return this.currentDataManager.getSnapshotsStarting(fromIdx);
    }

    size() {
        return this.currentDataManager.size();
    }

    clear() {
        this.currentDataManager.clear();
    }

    clearAllProjects() {
        let dManagers = this.dataManagers;
        this.dataManagers = new Map();
        return dManagers;
    }

    fireDataOpiration() {
        var e = new Event(this);
        for (let [key, listener] of this.dataListeners) {
            listener.dataChanged(e);
        }
    }
}