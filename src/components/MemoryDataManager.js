export default class MemoryDataManager {

    constructor({limit = 20} = {}) {
        this.snapshots = [];
        this.stamp = null;
        this.limit = Number.isInteger(limit) && limit > 0 ? limit : 20;
        this.activeIndex = -1;
    }

    getTimestamp() {
        return this.stamp;
    }

    timestamp() {
        if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
            this.stamp = performance.now();
            return;
        }
        this.stamp = Date.now();
    }

    getSnapshot(idx) {
        return this.snapshots[idx];
    }

    addSnapshot(snapshot) {
        if (this.activeIndex < this.snapshots.length - 1) {
            this.snapshots.splice(this.activeIndex + 1);
        }
        this.snapshots.push(snapshot);
        if (this.snapshots.length > this.limit) {
            this.snapshots.shift();
        }
        this.activeIndex = this.snapshots.length - 1;
        this.timestamp();
        return this.activeIndex;
    }

    popSnapshot() {
        return this.snapshots.pop();
    }

    popSnapshotsStarting(fromIdx) {
        let max = this.snapshots.length;
        let removed = this.snapshots.splice(fromIdx, max - fromIdx);
        if (this.snapshots.length === 0) {
            this.activeIndex = -1;
        } else if (this.activeIndex >= this.snapshots.length) {
            this.activeIndex = this.snapshots.length - 1;
        }
        return removed;
    }

    getSnapshotsStarting(fromIdx) {
        return this.snapshots.slice(fromIdx);
    }

    size() {
        return this.snapshots.length;
    }

    getCurrentSnapshot() {
        if (this.activeIndex < 0 || this.activeIndex >= this.snapshots.length) {
            return null;
        }
        return this.snapshots[this.activeIndex];
    }

    getActiveIndex() {
        return this.activeIndex;
    }

    canUndo() {
        return this.activeIndex > 0;
    }

    canRedo() {
        return this.activeIndex > -1 && this.activeIndex < this.snapshots.length - 1;
    }

    undo() {
        if (!this.canUndo()) {
            return null;
        }
        this.activeIndex -= 1;
        this.timestamp();
        return this.getCurrentSnapshot();
    }

    redo() {
        if (!this.canRedo()) {
            return null;
        }
        this.activeIndex += 1;
        this.timestamp();
        return this.getCurrentSnapshot();
    }

    clear() {
        this.snapshots = [];
        this.activeIndex = -1;
    }
}
