export const SPLIT_PANE_DEFAULT_ORIENTATION = "horizontal";
export const SPLIT_PANE_DEFAULT_PRIMARY_SIZE_PX = 240;
export const SPLIT_PANE_DEFAULT_MIN_START_SIZE_PX = 80;
export const SPLIT_PANE_DEFAULT_MIN_END_SIZE_PX = 80;
export const SPLIT_PANE_DEFAULT_MAX_START_SIZE_PX = null;
export const SPLIT_PANE_MIN_PRIMARY_SIZE_PX = SPLIT_PANE_DEFAULT_MIN_START_SIZE_PX;
export const SPLIT_PANE_MAX_PRIMARY_SIZE_PX = SPLIT_PANE_DEFAULT_MAX_START_SIZE_PX;

export function normalizeSplitPaneOrientation(value) {
    return value === "vertical" || value === "horizontal"
        ? value
        : undefined;
}

export function normalizeSplitPaneBoundarySizePx(value) {
    if (value == null) {
        return null;
    }
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return undefined;
    }
    return Math.max(0, Math.round(value));
}

export function normalizeSplitPanePrimarySizePx(value, {
    minSizePx = SPLIT_PANE_MIN_PRIMARY_SIZE_PX,
    maxSizePx = SPLIT_PANE_MAX_PRIMARY_SIZE_PX
} = {}) {
    if (value == null) {
        return null;
    }
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return undefined;
    }
    let normalizedMinSizePx = normalizeSplitPaneBoundarySizePx(minSizePx);
    let normalizedMaxSizePx = normalizeSplitPaneBoundarySizePx(maxSizePx);
    let min = Number.isFinite(normalizedMinSizePx)
        ? normalizedMinSizePx
        : SPLIT_PANE_MIN_PRIMARY_SIZE_PX;
    let max = Number.isFinite(normalizedMaxSizePx)
        ? Math.max(min, normalizedMaxSizePx)
        : null;
    let roundedValue = Math.round(value);

    return Number.isFinite(max)
        ? Math.max(min, Math.min(max, roundedValue))
        : Math.max(min, roundedValue);
}
