import AbstractModel from "./AbstractModel";

export default class TabSelectionModel extends AbstractModel {

    constructor() {
        super();
        this.selectedId = null;
        this.disabledIds = [];
    }

    getSelectedId() {
        return this.selectedId;
    }

    setSelectedId(id) {
        let normalizedId = typeof id === "string" && id.length > 0
            ? id
            : null;
        if (this.selectedId === normalizedId) {
            return false;
        }

        this.selectedId = normalizedId;
        this.fireStateChanged();
        return true;
    }

    clearSelection() {
        if (this.selectedId == null) {
            return false;
        }

        this.selectedId = null;
        this.fireStateChanged();
        return true;
    }

    hasSelection() {
        return this.selectedId != null;
    }

    getDisabledIds() {
        return this.disabledIds.slice();
    }

    addDisabledIds(ids) {
        if (!Array.isArray(ids) || ids.length === 0) {
            return false;
        }

        let changed = false;
        for (let i = 0; i < ids.length; i++) {
            let id = ids[i];
            if (typeof id !== "string" || id.length < 1 || this.disabledIds.indexOf(id) !== -1) {
                continue;
            }

            this.disabledIds.push(id);
            changed = true;
        }

        if (changed) {
            this.fireStateChanged();
        }
        return changed;
    }

    removeDisabledIds(ids) {
        if (!Array.isArray(ids) || ids.length === 0) {
            return false;
        }

        let nextDisabledIds = this.disabledIds.filter((id) => ids.indexOf(id) === -1);
        if (nextDisabledIds.length === this.disabledIds.length) {
            return false;
        }

        this.disabledIds = nextDisabledIds;
        this.fireStateChanged();
        return true;
    }

    clearDisabled() {
        if (this.disabledIds.length === 0) {
            return false;
        }

        this.disabledIds = [];
        this.fireStateChanged();
        return true;
    }

    isDisabled(id) {
        return typeof id === "string" && this.disabledIds.indexOf(id) !== -1;
    }

}
