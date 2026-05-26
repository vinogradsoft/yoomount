export const PALETTES_PANEL_DEFAULT_WIDTH_PX = 266;
export const PALETTES_PANEL_MIN_WIDTH_PX = 160;
export const PALETTES_PANEL_MAX_WIDTH_PX = 960;

export function normalizePalettesPanelWidthPx(value) {
    if (value == null) {
        return null;
    }
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return undefined;
    }
    return Math.max(PALETTES_PANEL_MIN_WIDTH_PX, Math.min(PALETTES_PANEL_MAX_WIDTH_PX, Math.round(value)));
}
