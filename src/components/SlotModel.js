import AbstractModel from "./AbstractModel";

export const SLOT_MIN_HEIGHT_PX = 82;
export const SLOT_MAX_HEIGHT_PX = 800;

export function normalizeSlotHeightPx(value) {
    if (value == null) {
        return null;
    }
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return undefined;
    }
    return Math.max(SLOT_MIN_HEIGHT_PX, Math.min(SLOT_MAX_HEIGHT_PX, Math.round(value)));
}

export default class SlotModel extends AbstractModel {

    constructor() {
        super();
        this.heightPx = null;
    }

    setSelected(select) {
        if (select === this.isSelected()) {
            return;
        }
        this.select = select;
        this.fireStateChanged();
    }

    isSelected() {
        return this.select;
    }

    setEnabled(enable) {
        if (this.isEnabled() === enable) {
            return;
        }
        this.enabled = enable;
        this.fireStateChanged();
    }

    isEnabled() {
        return this.enabled;
    }

    setHeightPx(heightPx) {
        let normalizedHeightPx = normalizeSlotHeightPx(heightPx);
        if (typeof normalizedHeightPx === "undefined") {
            return false;
        }
        if (this.heightPx === normalizedHeightPx) {
            return false;
        }
        this.heightPx = normalizedHeightPx;
        this.fireStateChanged();
        return true;
    }

    getHeightPx() {
        return this.heightPx;
    }

}
