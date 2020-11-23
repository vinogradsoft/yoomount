

export default class MemoryDataManager {

    constructor() {
        this.snapshots = [];
        this.timestamp;
    }

    getTimestamp() {
        return this.timestamp;
    }

    timestamp() {
        this.timestamp = performance.now();
    }

    getSnapshot(idx) {
        return this.snapshots[idx];
    }

    addSnapshot(snapshot) {
        this.snapshots.push(snapshot);
    }

    popSnapshot() {
        return this.snapshots.pop();
    }

    popSnapshotsStarting(fromIdx) {
        let max = this.snapshots.length;
        return this.snapshots.splice(fromIdx, max - fromIdx);
    }

    getSnapshotsStarting(fromIdx) {
        let max = this.snapshots.length;
        return this.snapshots.slice(fromIdx, max - fromIdx);
    }

    size() {
        return this.snapshots.length;
    }

    clear() {
        this.snapshots = [];
    }
}