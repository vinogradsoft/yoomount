import {STUDIO_THEME_TEMPLATE_DESCRIPTORS} from "./studio/templateDescriptors";

const RUNTIME_THEME_PACKS = Object.freeze({
    studio: STUDIO_THEME_TEMPLATE_DESCRIPTORS
});

export function getRuntimeThemePackNames() {
    return Object.keys(RUNTIME_THEME_PACKS);
}

export function resolveRuntimeThemePackTemplateDescriptors(packName) {
    if (typeof packName !== "string" || packName.length < 1) {
        return null;
    }
    return RUNTIME_THEME_PACKS[packName] || null;
}
