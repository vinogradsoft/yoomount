export const SPLIT_PANE_DEFAULT_ORIENTATION = "horizontal";
export const SPLIT_PANE_DEFAULT_PRIMARY_SIZE_PX = 240;
export const SPLIT_PANE_DEFAULT_MIN_START_SIZE_PX = 80;
export const SPLIT_PANE_DEFAULT_MIN_END_SIZE_PX = 80;
export const SPLIT_PANE_DEFAULT_MIN_PANE_SIZE_PX = 80;
export const SPLIT_PANE_DEFAULT_MAX_START_SIZE_PX = null;
export const SPLIT_PANE_MIN_PRIMARY_SIZE_PX = SPLIT_PANE_DEFAULT_MIN_START_SIZE_PX;
export const SPLIT_PANE_MAX_PRIMARY_SIZE_PX = SPLIT_PANE_DEFAULT_MAX_START_SIZE_PX;
export const SPLIT_PANE_DEFAULT_START_PANE_ID = "start";
export const SPLIT_PANE_DEFAULT_END_PANE_ID = "end";
export const SPLIT_PANE_PANE_ROLE_PREFIX = "pane:";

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

export function normalizeSplitPanePaneId(value) {
    if (typeof value !== "string") {
        return undefined;
    }
    let normalized = value.trim();
    return /^[A-Za-z0-9_-]+$/.test(normalized)
        ? normalized
        : undefined;
}

export function toSplitPanePaneRole(paneId) {
    let normalizedPaneId = normalizeSplitPanePaneId(paneId);
    return typeof normalizedPaneId === "undefined"
        ? null
        : SPLIT_PANE_PANE_ROLE_PREFIX + normalizedPaneId;
}

export function resolveSplitPanePaneIdFromRole(role) {
    if (typeof role !== "string" || !role.startsWith(SPLIT_PANE_PANE_ROLE_PREFIX)) {
        return null;
    }
    let paneId = normalizeSplitPanePaneId(role.substring(SPLIT_PANE_PANE_ROLE_PREFIX.length));
    return typeof paneId === "undefined" ? null : paneId;
}

export function normalizeSplitPanePaneSizePx(value, {
    minSizePx = SPLIT_PANE_DEFAULT_MIN_PANE_SIZE_PX,
    maxSizePx = null
} = {}) {
    return normalizeSplitPanePrimarySizePx(value, {
        minSizePx,
        maxSizePx
    });
}

export function normalizeSplitPanePaneDescriptor(value, fallbackId = null) {
    let source = typeof value === "string"
        ? {id: value}
        : value != null && typeof value === "object" && !Array.isArray(value)
            ? value
            : null;
    if (source == null) {
        return null;
    }

    let paneId = normalizeSplitPanePaneId(
        Object.prototype.hasOwnProperty.call(source, "id")
            ? source.id
            : fallbackId
    );
    if (typeof paneId === "undefined") {
        return null;
    }

    let minSizePx = normalizeSplitPaneBoundarySizePx(source.minSizePx);
    if (typeof minSizePx === "undefined") {
        minSizePx = null;
    }
    let resolvedMinSizePx = Number.isFinite(minSizePx)
        ? minSizePx
        : SPLIT_PANE_DEFAULT_MIN_PANE_SIZE_PX;

    let maxSizePx = normalizeSplitPaneBoundarySizePx(source.maxSizePx);
    if (typeof maxSizePx === "undefined") {
        maxSizePx = null;
    }
    if (Number.isFinite(maxSizePx)) {
        maxSizePx = Math.max(resolvedMinSizePx, maxSizePx);
    }

    let sizePx = normalizeSplitPanePaneSizePx(source.sizePx, {
        minSizePx: resolvedMinSizePx,
        maxSizePx: maxSizePx
    });
    if (typeof sizePx === "undefined") {
        sizePx = null;
    }

    return {
        id: paneId,
        sizePx: Number.isFinite(sizePx) ? sizePx : null,
        minSizePx: Number.isFinite(minSizePx) ? minSizePx : null,
        maxSizePx: Number.isFinite(maxSizePx) ? maxSizePx : null
    };
}

export function createDefaultSplitPaneDescriptors() {
    return [{
        id: SPLIT_PANE_DEFAULT_START_PANE_ID,
        sizePx: null,
        minSizePx: null,
        maxSizePx: null
    }, {
        id: SPLIT_PANE_DEFAULT_END_PANE_ID,
        sizePx: null,
        minSizePx: null,
        maxSizePx: null
    }];
}
