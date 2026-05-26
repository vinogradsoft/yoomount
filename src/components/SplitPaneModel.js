export const SPLIT_PANE_DEFAULT_ORIENTATION = "horizontal";
export const SPLIT_PANE_DEFAULT_PRIMARY_SIZE_PX = 240;
export const SPLIT_PANE_MIN_PRIMARY_SIZE_PX = 80;
export const SPLIT_PANE_MAX_PRIMARY_SIZE_PX = 2000;

export function normalizeSplitPaneOrientation(value) {
    return value === "vertical" || value === "horizontal"
        ? value
        : undefined;
}

export function normalizeSplitPanePrimarySizePx(value) {
    if (value == null) {
        return null;
    }
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return undefined;
    }
    return Math.max(
        SPLIT_PANE_MIN_PRIMARY_SIZE_PX,
        Math.min(SPLIT_PANE_MAX_PRIMARY_SIZE_PX, Math.round(value))
    );
}
