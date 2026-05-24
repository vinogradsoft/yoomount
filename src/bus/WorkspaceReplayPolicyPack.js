import {
    WORKSPACE_CLOSE_CONTEXT,
    WORKSPACE_CLOSE_ACTIVE_CONTEXT,
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW
} from "../planning/WorkspacePlanningIntentNames";
import {
    ACTIVE_CONTEXT_ALIAS,
    LAST_OPENED_CONTEXT_ALIAS,
    OPEN_CONTEXT_ALIAS_PREFIX,
    WORKSPACE_REPLAY_CONTEXT_ALIASES,
    isOpenContextAlias,
    isWorkspaceReplayAlias
} from "./WorkspaceReplayAliases";
import {resolveWorkspaceHostCapability} from "../planning/WorkspaceHostCapabilityResolution";

const MACRO_RECORD_MODE = "macro-record";

export const DEFAULT_MACRO_RECORD_ALLOWLIST = Object.freeze([
    WORKSPACE_OPEN_CONTEXT
]);

export const WORKSPACE_SESSION_MACRO_ALLOWLIST = Object.freeze([
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW
]);

export const WORKSPACE_SESSION_CLOSE_MACRO_ALLOWLIST = Object.freeze([
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW,
    WORKSPACE_CLOSE_ACTIVE_CONTEXT
]);

export const WORKSPACE_SESSION_DIRECT_CLOSE_MACRO_ALLOWLIST = Object.freeze([
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW,
    WORKSPACE_CLOSE_ACTIVE_CONTEXT,
    WORKSPACE_CLOSE_CONTEXT
]);

function getWorkspaceHost(bus) {
    if (bus == null || typeof bus.getCapabilityResolver !== "function") {
        return null;
    }

    let resolver = bus.getCapabilityResolver();
    if (resolver == null || typeof resolver.resolve !== "function") {
        return null;
    }

    return resolveWorkspaceHostCapability(resolver);
}

function getSelectedContextId(workspaceHost) {
    if (workspaceHost != null && typeof workspaceHost.getActiveContextId === "function") {
        return workspaceHost.getActiveContextId();
    }
    return null;
}

function getContextCount(workspaceHost) {
    if (workspaceHost != null && typeof workspaceHost.getContextDescriptors === "function") {
        return workspaceHost.getContextDescriptors().length;
    }
    return 0;
}

function hasContext(workspaceHost, contextId) {
    if (typeof contextId !== "string" || contextId.length < 1 || workspaceHost == null) {
        return false;
    }

    if (typeof workspaceHost.hasContext === "function") {
        return workspaceHost.hasContext(contextId);
    }

    if (typeof workspaceHost.getContextDescriptors === "function") {
        let descriptors = workspaceHost.getContextDescriptors();
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i] != null && descriptors[i].contextId === contextId) {
                return true;
            }
        }
    }

    return false;
}

function getContextDescriptor(workspaceHost, contextId) {
    if (typeof contextId !== "string" || contextId.length < 1 || workspaceHost == null) {
        return null;
    }

    if (typeof workspaceHost.getContextDescriptorById === "function") {
        return workspaceHost.getContextDescriptorById(contextId);
    }

    if (typeof workspaceHost.getContextDescriptors !== "function") {
        return null;
    }

    let descriptors = workspaceHost.getContextDescriptors();
    for (let i = 0; i < descriptors.length; i++) {
        if (descriptors[i] != null && descriptors[i].contextId === contextId) {
            return descriptors[i];
        }
    }

    return null;
}

function canObserveContextActiveView(workspaceHost, contextId) {
    let descriptor = getContextDescriptor(workspaceHost, contextId);
    if (descriptor == null || typeof descriptor !== "object") {
        return false;
    }

    if (Object.prototype.hasOwnProperty.call(descriptor, "activeViewId")) {
        return true;
    }

    let contextData = descriptor.contextData;
    return contextData != null &&
        typeof contextData === "object" &&
        Object.prototype.hasOwnProperty.call(contextData, "activeViewId");
}

function getContextActiveViewId(workspaceHost, contextId) {
    let descriptor = getContextDescriptor(workspaceHost, contextId);
    if (descriptor == null || typeof descriptor !== "object") {
        return null;
    }

    let contextData = descriptor.contextData;
    if (contextData != null && typeof contextData === "object" && typeof contextData.activeViewId === "string") {
        return contextData.activeViewId;
    }

    return typeof descriptor.activeViewId === "string" ? descriptor.activeViewId : null;
}

function getMeta(raw) {
    let body = raw != null ? raw.body : null;
    if (body == null || typeof body !== "object") {
        return null;
    }
    let meta = body.meta;
    if (meta == null || typeof meta !== "object") {
        return null;
    }
    return meta;
}

function ensureMeta(raw) {
    let body = raw != null ? raw.body : null;
    if (body == null || typeof body !== "object") {
        return null;
    }
    if (body.meta == null || typeof body.meta !== "object") {
        body.meta = {};
    }
    return body.meta;
}

function resolveContextAlias(raw) {
    let meta = getMeta(raw);
    return meta != null && typeof meta.contextAlias === "string" && meta.contextAlias.length > 0
        ? meta.contextAlias
        : null;
}

function resolveContextId(raw) {
    let meta = getMeta(raw);
    if (meta == null) {
        return null;
    }
    if (typeof meta.contextId === "string" && meta.contextId.length > 0) {
        return meta.contextId;
    }
    if (typeof meta.id === "string" && meta.id.length > 0) {
        return meta.id;
    }
    if (typeof meta.tabId === "string" && meta.tabId.length > 0) {
        return meta.tabId;
    }
    return null;
}

function resolveViewId(raw) {
    let meta = getMeta(raw);
    return meta != null && typeof meta.viewId === "string" && meta.viewId.length > 0
        ? meta.viewId
        : null;
}

function getContextReference(raw) {
    return {
        contextId: resolveContextId(raw),
        contextAlias: resolveContextAlias(raw)
    };
}

function getRawBody(record) {
    return record != null && record.raw != null ? record.raw.body : null;
}

function getPayloadBody(record) {
    return record != null ? record.payload : null;
}

function ensureRecordMeta(record) {
    let rawBody = getRawBody(record);
    let payloadBody = getPayloadBody(record);
    if (rawBody == null || payloadBody == null) {
        return null;
    }
    if (rawBody.meta == null || typeof rawBody.meta !== "object") {
        rawBody.meta = {};
    }
    if (payloadBody.meta == null || typeof payloadBody.meta !== "object") {
        payloadBody.meta = {};
    }
    return {
        rawMeta: rawBody.meta,
        payloadMeta: payloadBody.meta
    };
}

function resolveContextIdFromMessage(message) {
    let meta = message != null ? message.meta : null;
    if (meta == null || typeof meta !== "object") {
        return null;
    }
    if (typeof meta.contextId === "string" && meta.contextId.length > 0) {
        return meta.contextId;
    }
    if (typeof meta.id === "string" && meta.id.length > 0) {
        return meta.id;
    }
    if (typeof meta.tabId === "string" && meta.tabId.length > 0) {
        return meta.tabId;
    }
    return null;
}

function isContextAliasReplayMessage(name) {
    return name === WORKSPACE_SELECT_CONTEXT ||
        name === WORKSPACE_CLOSE_CONTEXT ||
        name === WORKSPACE_SET_ACTIVE_VIEW;
}

function waitFor(fn, {timeoutMs = 2000, intervalMs = 20, label = "condition"} = {}) {
    let startedAt = Date.now();

    return new Promise(function (resolve, reject) {
        let tick = async function () {
            try {
                let result = await fn();
                if (result) {
                    resolve(result);
                    return;
                }
            } catch (error) {
                reject(error);
                return;
            }

            if (Date.now() - startedAt >= timeoutMs) {
                reject(new Error("Timeout while waiting for " + label));
                return;
            }

            setTimeout(tick, intervalMs);
        };

        tick();
    });
}

function pruneMacroAliases(state, workspaceHost) {
    Array.from(state.contextIdByAlias.entries()).forEach(function ([alias, contextId]) {
        if (hasContext(workspaceHost, contextId)) {
            return;
        }
        state.contextIdByAlias.delete(alias);
        state.aliasByContextId.delete(contextId);
        if (state.lastOpenedAlias === alias) {
            state.lastOpenedAlias = null;
        }
    });
}

function bindContextAlias(state, alias, contextId) {
    if (typeof alias !== "string" || alias.length < 1) {
        return;
    }
    if (typeof contextId !== "string" || contextId.length < 1) {
        return;
    }

    state.contextIdByAlias.set(alias, contextId);
    state.aliasByContextId.set(contextId, alias);
    state.lastOpenedAlias = alias;
}

function getOpenContextAlias(state) {
    state.nextOpenIndex += 1;
    return OPEN_CONTEXT_ALIAS_PREFIX + state.nextOpenIndex;
}

class WorkspaceRecorderSession {

    constructor({cfg = null, bus = null} = {}) {
        this.cfg = cfg;
        this.bus = bus;
        this.state = {
            pendingOpenAliases: [],
            nextOpenIndex: 0,
            aliasByContextId: new Map(),
            contextIdByAlias: new Map(),
            activeContextId: null,
            lastOpenedAlias: null
        };
    }

    annotateRecord(record) {
        if (this.cfg == null ||
            this.cfg.mode !== MACRO_RECORD_MODE ||
            record == null ||
            record.phase !== "send") {
            return;
        }

        let meta = ensureRecordMeta(record);
        if (meta == null) {
            return;
        }

        if (record.normalizedName === WORKSPACE_OPEN_CONTEXT) {
            let alias = typeof meta.rawMeta.contextAlias === "string" && meta.rawMeta.contextAlias.length > 0
                ? meta.rawMeta.contextAlias
                : getOpenContextAlias(this.state);
            meta.rawMeta.contextAlias = alias;
            meta.payloadMeta.contextAlias = alias;
            this.state.pendingOpenAliases.push(alias);
            return;
        }

        if (record.normalizedName === WORKSPACE_CLOSE_ACTIVE_CONTEXT) {
            meta.rawMeta.contextAlias = ACTIVE_CONTEXT_ALIAS;
            meta.payloadMeta.contextAlias = ACTIVE_CONTEXT_ALIAS;
            return;
        }

        if (record.normalizedName !== WORKSPACE_SELECT_CONTEXT &&
            record.normalizedName !== WORKSPACE_CLOSE_CONTEXT &&
            record.normalizedName !== WORKSPACE_SET_ACTIVE_VIEW) {
            return;
        }

        let contextId = resolveContextIdFromMessage(getRawBody(record));
        if (contextId == null) {
            return;
        }

        let alias = this.state.aliasByContextId.get(contextId);
        if (typeof alias === "string" && alias.length > 0) {
            meta.rawMeta.contextAlias = alias;
            meta.payloadMeta.contextAlias = alias;
        }
    }

    syncDispatchState(message) {
        if (this.cfg == null || this.cfg.mode !== MACRO_RECORD_MODE) {
            return;
        }

        let workspaceHost = getWorkspaceHost(this.bus);
        if (workspaceHost == null) {
            return;
        }

        pruneMacroAliases(this.state, workspaceHost);

        if (message != null && message.name === WORKSPACE_OPEN_CONTEXT) {
            let alias = this.state.pendingOpenAliases.shift() || getOpenContextAlias(this.state);
            bindContextAlias(this.state, alias, getSelectedContextId(workspaceHost));
        }

        pruneMacroAliases(this.state, workspaceHost);
        this.state.activeContextId = getSelectedContextId(workspaceHost);
        if (this.state.lastOpenedAlias == null && this.state.activeContextId != null) {
            let alias = this.state.aliasByContextId.get(this.state.activeContextId);
            if (typeof alias === "string" && alias.length > 0) {
                this.state.lastOpenedAlias = alias;
            }
        }
    }
}

function createValidationState(bus) {
    let workspaceHost = getWorkspaceHost(bus);
    let count = getContextCount(workspaceHost);

    return {
        bus: bus,
        contextCount: count,
        nextOpenIndex: 0,
        knownAliases: new Set(),
        lastOpenedAlias: null,
        activeAvailable: count > 0
    };
}

function createOpenAlias(state, raw) {
    let existing = resolveContextAlias(raw);
    if (typeof existing === "string" && existing.length > 0) {
        return existing;
    }
    state.nextOpenIndex += 1;
    return OPEN_CONTEXT_ALIAS_PREFIX + state.nextOpenIndex;
}

function validateContextAlias(state, alias) {
    if (alias === ACTIVE_CONTEXT_ALIAS) {
        return state.activeAvailable ? null : "Active workspace context is required for alias \"@active\"";
    }
    if (alias === LAST_OPENED_CONTEXT_ALIAS) {
        return state.lastOpenedAlias != null ? null : "Alias \"@last-opened\" is not available";
    }
    if (isOpenContextAlias(alias)) {
        return state.knownAliases.has(alias)
            ? null
            : "Workspace alias \"" + alias + "\" is not available for replay";
    }
    return isWorkspaceReplayAlias(alias)
        ? null
        : "Unsupported workspace alias \"" + alias + "\"";
}

class WorkspaceReplayValidationSession {

    constructor({bus = null} = {}) {
        this.state = createValidationState(bus);
    }

    validate(item) {
        let raw = item != null ? item.raw : null;
        if (raw == null || raw.body == null) {
            return null;
        }

        let reference = getContextReference(raw);

        if (item.normalizedName === WORKSPACE_SET_ACTIVE_VIEW && resolveViewId(raw) == null) {
            return "WORKSPACE_SET_ACTIVE_VIEW requires meta.viewId";
        }

        if (reference.contextAlias != null && isContextAliasReplayMessage(item.normalizedName)) {
            return validateContextAlias(this.state, reference.contextAlias);
        }

        if (item.normalizedName === WORKSPACE_SELECT_CONTEXT) {
            let contextId = reference.contextId;
            if (contextId == null) {
                return "WORKSPACE_SELECT_CONTEXT requires meta.contextId or meta.contextAlias";
            }

            let workspaceHost = getWorkspaceHost(this.state.bus);
            if (workspaceHost == null) {
                return "Workspace host capability is required for workspace selection replay";
            }

            if (!hasContext(workspaceHost, contextId)) {
                return "Workspace context \"" + contextId + "\" is not available for replay";
            }
        }

        if (item.normalizedName === WORKSPACE_CLOSE_CONTEXT) {
            let contextId = reference.contextId;
            if (contextId == null && reference.contextAlias == null) {
                return "WORKSPACE_CLOSE_CONTEXT requires meta.contextId or meta.contextAlias";
            }

            if (reference.contextAlias == null) {
                let workspaceHost = getWorkspaceHost(this.state.bus);
                if (workspaceHost == null) {
                    return "Workspace host capability is required for workspace close replay";
                }

                if (!hasContext(workspaceHost, contextId)) {
                    return "Workspace context \"" + contextId + "\" is not available for replay";
                }
            }
        }

        if (item.normalizedName === WORKSPACE_SET_ACTIVE_VIEW) {
            let contextId = reference.contextId;
            if (contextId == null && reference.contextAlias == null) {
                return "WORKSPACE_SET_ACTIVE_VIEW requires meta.contextId or meta.contextAlias";
            }

            if (reference.contextAlias == null) {
                let workspaceHost = getWorkspaceHost(this.state.bus);
                if (workspaceHost == null) {
                    return "Workspace host capability is required for workspace active view replay";
                }

                if (!hasContext(workspaceHost, contextId)) {
                    return "Workspace context \"" + contextId + "\" is not available for replay";
                }
            }
        }

        if (item.normalizedName === WORKSPACE_CLOSE_ACTIVE_CONTEXT && this.state.activeAvailable !== true) {
            return "WORKSPACE_CLOSE_ACTIVE_CONTEXT requires an active workspace context";
        }

        return null;
    }

    consume(item) {
        if (item.normalizedName === WORKSPACE_OPEN_CONTEXT) {
            let alias = createOpenAlias(this.state, item.raw);
            this.state.knownAliases.add(alias);
            this.state.lastOpenedAlias = alias;
            this.state.contextCount += 1;
            this.state.activeAvailable = true;
            return;
        }

        if (item.normalizedName === WORKSPACE_SELECT_CONTEXT) {
            this.state.activeAvailable = this.state.contextCount > 0;
            return;
        }

        if (item.normalizedName === WORKSPACE_CLOSE_CONTEXT || item.normalizedName === WORKSPACE_CLOSE_ACTIVE_CONTEXT) {
            let alias = resolveContextAlias(item.raw);
            if (alias != null && isOpenContextAlias(alias)) {
                this.state.knownAliases.delete(alias);
                if (this.state.lastOpenedAlias === alias) {
                    this.state.lastOpenedAlias = null;
                }
            }
            this.state.contextCount = Math.max(0, this.state.contextCount - 1);
            this.state.activeAvailable = this.state.contextCount > 0;
        }
    }
}

function createReplayState(bus) {
    let workspaceHost = getWorkspaceHost(bus);
    return {
        workspaceHost: workspaceHost,
        nextOpenIndex: 0,
        aliasToContextId: new Map(),
        lastOpenedAlias: null,
        activeContextId: getSelectedContextId(workspaceHost)
    };
}

function getReplaySnapshot(state) {
    return {
        count: getContextCount(state.workspaceHost),
        activeContextId: getSelectedContextId(state.workspaceHost)
    };
}

function resolveReplayContextAlias(state, alias) {
    if (alias === ACTIVE_CONTEXT_ALIAS) {
        return state.activeContextId;
    }
    if (alias === LAST_OPENED_CONTEXT_ALIAS) {
        if (state.lastOpenedAlias == null) {
            return null;
        }
        return state.aliasToContextId.get(state.lastOpenedAlias) || null;
    }
    if (isOpenContextAlias(alias)) {
        return state.aliasToContextId.get(alias) || null;
    }
    return null;
}

function pruneReplayAliases(state) {
    Array.from(state.aliasToContextId.entries()).forEach(function ([alias, contextId]) {
        if (hasContext(state.workspaceHost, contextId)) {
            return;
        }
        state.aliasToContextId.delete(alias);
        if (state.lastOpenedAlias === alias) {
            state.lastOpenedAlias = null;
        }
    });
}

class WorkspaceReplayRuntimeSession {

    constructor({bus = null} = {}) {
        this.state = createReplayState(bus);
    }

    snapshot() {
        return getReplaySnapshot(this.state);
    }

    prepareEnvelope(item, raw) {
        let meta = ensureMeta(raw);
        let openAlias = null;

        if (item.normalizedName === WORKSPACE_OPEN_CONTEXT) {
            openAlias = createOpenAlias(this.state, raw);
            meta.contextAlias = openAlias;
        }

        if (isContextAliasReplayMessage(item.normalizedName)) {
            let alias = resolveContextAlias(raw);
            if (alias != null) {
                let contextId = resolveReplayContextAlias(this.state, alias);
                if (contextId == null) {
                    throw new Error("Workspace alias \"" + alias + "\" could not be resolved during replay");
                }
                meta.contextId = contextId;
            }
        }

        if (item.normalizedName === WORKSPACE_CLOSE_ACTIVE_CONTEXT) {
            meta.contextAlias = ACTIVE_CONTEXT_ALIAS;
        }

        return {
            openAlias: openAlias,
            sentContextId: isContextAliasReplayMessage(item.normalizedName)
                ? resolveContextId(raw)
                : null,
            sentViewId: item.normalizedName === WORKSPACE_SET_ACTIVE_VIEW ? resolveViewId(raw) : null
        };
    }

    async waitForEffect(item, beforeSnapshot, context) {
        if (this.state.workspaceHost == null) {
            if (item.normalizedName === WORKSPACE_SELECT_CONTEXT ||
                item.normalizedName === WORKSPACE_CLOSE_CONTEXT ||
                item.normalizedName === WORKSPACE_CLOSE_ACTIVE_CONTEXT ||
                item.normalizedName === WORKSPACE_SET_ACTIVE_VIEW) {
                await Promise.resolve();
            }
            return;
        }

        if (item.normalizedName === WORKSPACE_OPEN_CONTEXT) {
            await waitFor(() => {
                return getContextCount(this.state.workspaceHost) > beforeSnapshot.count;
            }, {
                label: "workspace open replay effect"
            });
            return;
        }

        if (item.normalizedName === WORKSPACE_SELECT_CONTEXT && context != null && context.sentContextId != null) {
            await waitFor(() => {
                return getSelectedContextId(this.state.workspaceHost) === context.sentContextId;
            }, {
                label: "workspace select replay effect"
            });
            return;
        }

        if (item.normalizedName === WORKSPACE_SET_ACTIVE_VIEW &&
            context != null &&
            context.sentContextId != null &&
            context.sentViewId != null &&
            canObserveContextActiveView(this.state.workspaceHost, context.sentContextId)) {
            await waitFor(() => {
                return getContextActiveViewId(this.state.workspaceHost, context.sentContextId) === context.sentViewId;
            }, {
                label: "workspace active view replay effect"
            });
            return;
        }

        if (item.normalizedName === WORKSPACE_CLOSE_CONTEXT || item.normalizedName === WORKSPACE_CLOSE_ACTIVE_CONTEXT) {
            await waitFor(() => {
                return getContextCount(this.state.workspaceHost) < beforeSnapshot.count;
            }, {
                label: "workspace close replay effect"
            });
        }
    }

    consume(item, context = null) {
        if (this.state.workspaceHost == null) {
            return;
        }

        pruneReplayAliases(this.state);
        this.state.activeContextId = getSelectedContextId(this.state.workspaceHost);

        if (item.normalizedName === WORKSPACE_OPEN_CONTEXT &&
            context != null &&
            context.openAlias != null &&
            this.state.activeContextId != null) {
            this.state.aliasToContextId.set(context.openAlias, this.state.activeContextId);
            this.state.lastOpenedAlias = context.openAlias;
        }

        pruneReplayAliases(this.state);
    }
}

export const WORKSPACE_REPLAY_POLICY_PACK = Object.freeze({
    id: "workspace",

    getDefaultMacroRecordAllowlist() {
        return DEFAULT_MACRO_RECORD_ALLOWLIST;
    },

    createRecorderSession(context = {}) {
        return new WorkspaceRecorderSession(context);
    },

    getReplayPolicyConfig() {
        return {
            causalityPolicy: {
                blockGraphWarnings: ["causality-cycle"]
            }
        };
    },

    createReplayValidationSession(context = {}) {
        return new WorkspaceReplayValidationSession(context);
    },

    createReplayRuntimeSession(context = {}) {
        return new WorkspaceReplayRuntimeSession(context);
    }
});

export default WORKSPACE_REPLAY_POLICY_PACK;

export {
    ACTIVE_CONTEXT_ALIAS,
    LAST_OPENED_CONTEXT_ALIAS,
    OPEN_CONTEXT_ALIAS_PREFIX,
    WORKSPACE_REPLAY_CONTEXT_ALIASES
};
