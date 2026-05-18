import {WORKSPACE_HOST_CAPABILITY} from "./WorkspaceCapabilityNames";

export const DEFAULT_WORKSPACE_HOST_CAPABILITY_QUERY = Object.freeze({
    scope: "global"
});

function normalizeString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function normalizeWorkspaceHostCapabilityQuery(input = null) {
    let source = input != null && typeof input === "object" ? input : {};
    let query = {
        scope: normalizeString(source.scope) || DEFAULT_WORKSPACE_HOST_CAPABILITY_QUERY.scope
    };
    let room = normalizeString(source.room);
    let preferPluginId = normalizeString(source.preferPluginId);
    let preferInstanceId = normalizeString(source.preferInstanceId);

    if (room != null) {
        query.room = room;
    }
    if (preferPluginId != null) {
        query.preferPluginId = preferPluginId;
    }
    if (preferInstanceId != null) {
        query.preferInstanceId = preferInstanceId;
    }
    if (source.allowDeferred === true) {
        query.allowDeferred = true;
    }
    if (Object.prototype.hasOwnProperty.call(source, "requireReady")) {
        query.requireReady = source.requireReady !== false;
    }

    return query;
}

export function resolveWorkspaceHostCapability(capabilityResolver = null, query = null) {
    if (capabilityResolver == null || typeof capabilityResolver.resolve !== "function") {
        return null;
    }

    let resolution = capabilityResolver.resolve(
        WORKSPACE_HOST_CAPABILITY,
        normalizeWorkspaceHostCapabilityQuery(query)
    );
    return resolution != null && resolution.api != null ? resolution.api : null;
}
