import {createJobMessage} from "./BusJobMessage";

export const CREATE_MENU_ITEMS = "CREATE_MENU_ITEMS";
export const UPDATE_MENU_ITEMS = "UPDATE_MENU_ITEMS";
export const REMOVE_MENU_ITEMS = "REMOVE_MENU_ITEMS";

export const PALETTES_TOGGLE_PLUGIN = "PALETTES_TOGGLE_PLUGIN";
export const INSTRUMENTS_TOGGLE_PLUGIN = "INSTRUMENTS_TOGGLE_PLUGIN";
export const EXTERNAL_PLUGIN_HOST_SHOW = "EXTERNAL_PLUGIN_HOST_SHOW";
export const EXTERNAL_PLUGIN_HOST_HIDE = "EXTERNAL_PLUGIN_HOST_HIDE";
export const EXTERNAL_PLUGIN_HOST_TOGGLE = "EXTERNAL_PLUGIN_HOST_TOGGLE";

export const PLATFORM_UI_MESSAGE_FAMILY = "platform-ui";
export const PLATFORM_UI_MENU_ROOM = "platform.ui.menu";
export const PLATFORM_UI_PLACEMENT_ROOM = "platform.ui.placement";
export const PLATFORM_UI_MESSAGE_SEMANTIC = "semantic";

const PLUGIN_PLACEMENT_TOGGLE_NAMES = Object.freeze({
    palettes: PALETTES_TOGGLE_PLUGIN,
    instruments: INSTRUMENTS_TOGGLE_PLUGIN
});

function createPlatformUiMessageDescriptor(room, {
    recordable = false,
    replayable = false
} = {}) {
    let descriptor = {
        family: PLATFORM_UI_MESSAGE_FAMILY,
        semantic: PLATFORM_UI_MESSAGE_SEMANTIC,
        transient: false
    };

    if (typeof room === "string" && room.length > 0) {
        descriptor.room = room;
    }
    if (recordable === true) {
        descriptor.recordable = true;
    }
    if (replayable === true) {
        descriptor.replayable = true;
    }

    return Object.freeze(descriptor);
}

export const PLATFORM_UI_MESSAGE_DESCRIPTORS = Object.freeze({
    [CREATE_MENU_ITEMS]: createPlatformUiMessageDescriptor(PLATFORM_UI_MENU_ROOM),
    [UPDATE_MENU_ITEMS]: createPlatformUiMessageDescriptor(PLATFORM_UI_MENU_ROOM),
    [REMOVE_MENU_ITEMS]: createPlatformUiMessageDescriptor(PLATFORM_UI_MENU_ROOM),
    [PALETTES_TOGGLE_PLUGIN]: createPlatformUiMessageDescriptor(PLATFORM_UI_PLACEMENT_ROOM, {
        recordable: true,
        replayable: true
    }),
    [INSTRUMENTS_TOGGLE_PLUGIN]: createPlatformUiMessageDescriptor(PLATFORM_UI_PLACEMENT_ROOM, {
        recordable: true,
        replayable: true
    }),
    [EXTERNAL_PLUGIN_HOST_SHOW]: createPlatformUiMessageDescriptor(null, {
        recordable: true,
        replayable: true
    }),
    [EXTERNAL_PLUGIN_HOST_HIDE]: createPlatformUiMessageDescriptor(null, {
        recordable: true,
        replayable: true
    }),
    [EXTERNAL_PLUGIN_HOST_TOGGLE]: createPlatformUiMessageDescriptor(null, {
        recordable: true,
        replayable: true
    })
});

const PLATFORM_UI_MESSAGE_NAMES = new Set([
    CREATE_MENU_ITEMS,
    UPDATE_MENU_ITEMS,
    REMOVE_MENU_ITEMS,
    PALETTES_TOGGLE_PLUGIN,
    INSTRUMENTS_TOGGLE_PLUGIN,
    EXTERNAL_PLUGIN_HOST_SHOW,
    EXTERNAL_PLUGIN_HOST_HIDE,
    EXTERNAL_PLUGIN_HOST_TOGGLE
]);

export function normalizePluginPlacementArea(area = null) {
    if (typeof area !== "string") {
        return null;
    }

    let normalized = area.trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(PLUGIN_PLACEMENT_TOGGLE_NAMES, normalized)
        ? normalized
        : null;
}

export function resolvePluginPlacementToggleMessageName(area = null) {
    let normalized = normalizePluginPlacementArea(area);
    return normalized != null
        ? PLUGIN_PLACEMENT_TOGGLE_NAMES[normalized]
        : null;
}

export function isPluginPlacementMessageName(name = null) {
    return typeof name === "string"
        && (
            name === PALETTES_TOGGLE_PLUGIN
            || name === INSTRUMENTS_TOGGLE_PLUGIN
        );
}

export function isExternalPluginHostVisibilityMessageName(name = null) {
    return typeof name === "string"
        && (
            name === EXTERNAL_PLUGIN_HOST_SHOW
            || name === EXTERNAL_PLUGIN_HOST_HIDE
            || name === EXTERNAL_PLUGIN_HOST_TOGGLE
        );
}

export function isPlatformUiMessageName(name = null) {
    return typeof name === "string" && PLATFORM_UI_MESSAGE_NAMES.has(name);
}

export function resolvePlatformUiMessageDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(PLATFORM_UI_MESSAGE_DESCRIPTORS, name)
        ? PLATFORM_UI_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createPlatformUiJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolvePlatformUiMessageDescriptor(name) || {};
    let semantic = typeof options.semantic === "string"
        ? options.semantic
        : descriptor.semantic;
    let transient = typeof options.transient === "boolean"
        ? options.transient
        : descriptor.transient;
    return createJobMessage(name, {
        meta: meta,
        family: descriptor.family,
        room: typeof options.room === "string" ? options.room : descriptor.room,
        semantic: semantic,
        transient: transient,
        priority: options.priority,
        sessionId: options.sessionId
    });
}
