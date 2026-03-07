import {
    WORKSPACE_CLOSE_CONTEXT,
    WORKSPACE_CLOSE_ACTIVE_CONTEXT,
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT
} from "../planning/WorkspacePlanningIntentNames";
import {
    ACTIVE_CONTEXT_ALIAS,
    LAST_OPENED_CONTEXT_ALIAS,
    OPEN_CONTEXT_ALIAS_PREFIX
} from "./WorkspaceReplayAliases";
import {classifyBusEnvelope, classifyBusMessage, isPlatformUiToggle} from "./BusMessageClassifier";

export const BUS_RECORDER_MODES = Object.freeze({
    TRACE_ALL_BUS: 'trace-all-bus',
    TRACE_DOMAIN: 'trace-domain',
    MACRO_RECORD: 'macro-record',
    TRANSPORT_DEBUG: 'transport-debug'
});

export const DEFAULT_MACRO_RECORD_ALLOWLIST = Object.freeze([
    WORKSPACE_OPEN_CONTEXT
]);

export const WORKSPACE_SESSION_MACRO_ALLOWLIST = Object.freeze([
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT
]);

export const WORKSPACE_SESSION_CLOSE_MACRO_ALLOWLIST = Object.freeze([
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_CLOSE_ACTIVE_CONTEXT
]);

export const WORKSPACE_SESSION_DIRECT_CLOSE_MACRO_ALLOWLIST = Object.freeze([
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_CLOSE_ACTIVE_CONTEXT,
    WORKSPACE_CLOSE_CONTEXT
]);

function getConfig() {
    if (typeof globalThis === 'undefined') {
        return null;
    }

    let cfg = globalThis.__CH_BUS_RECORDER__;

    if (!cfg) {
        return null;
    }

    if (cfg === true) {
        return {};
    }

    if (typeof cfg !== 'object') {
        return null;
    }

    if (cfg.enabled === false) {
        return null;
    }

    return cfg;
}

function cloneValue(value) {
    if (typeof value === 'undefined') {
        return undefined;
    }

    if (typeof structuredClone === 'function') {
        try {
            return structuredClone(value);
        } catch (error) {
        }
    }

    try {
        return JSON.parse(JSON.stringify(value));
    } catch (error) {
        return value;
    }
}

function getMode(cfg) {
    if (typeof cfg.mode === 'string' && cfg.mode.length > 0) {
        return cfg.mode;
    }
    return BUS_RECORDER_MODES.TRACE_ALL_BUS;
}

function getAllowlist(cfg) {
    let allowlist = Array.isArray(cfg.allow) && cfg.allow.length > 0
        ? cfg.allow
        : DEFAULT_MACRO_RECORD_ALLOWLIST;
    return new Set(allowlist);
}

function getLog(cfg) {
    let key = getLogKey(cfg);
    if (!Array.isArray(globalThis[key])) {
        globalThis[key] = [];
    }
    return globalThis[key];
}

function getLogKey(cfg) {
    return typeof cfg.logKey === 'string' && cfg.logKey.length > 0 ? cfg.logKey : '__CH_BUS_RECORDER_LOG__';
}

function createMacroState(cfg) {
    return {
        mode: getMode(cfg),
        logKey: getLogKey(cfg),
        nextOpenIndex: 0,
        pendingOpenAliases: [],
        aliasByContextId: new Map(),
        contextIdByAlias: new Map(),
        activeContextId: null,
        lastOpenedAlias: null,
        storedCount: 0
    };
}

function getMacroState(cfg) {
    let key = typeof cfg.stateKey === 'string' && cfg.stateKey.length > 0
        ? cfg.stateKey
        : '__CH_BUS_RECORDER_STATE__';
    let state = globalThis[key];
    let log = getLog(cfg);

    if (state == null ||
        typeof state !== 'object' ||
        state.mode !== getMode(cfg) ||
        state.logKey !== getLogKey(cfg) ||
        (log.length === 0 && state.storedCount > 0)) {
        state = createMacroState(cfg);
        globalThis[key] = state;
    }

    state.storedCount = log.length;
    return state;
}

function resolveRecorderBus(cfg) {
    if (typeof cfg.getBus === 'function') {
        return cfg.getBus() || null;
    }
    if (cfg.bus != null) {
        return cfg.bus;
    }
    if (typeof globalThis !== 'undefined' && globalThis.__CH_DEBUG_BUS__) {
        return globalThis.__CH_DEBUG_BUS__;
    }
    return null;
}

function getTabbedPane(bus) {
    if (bus == null || typeof bus.getPluginStorage !== 'function') {
        return null;
    }
    let storage = bus.getPluginStorage();
    if (storage == null || typeof storage.getPluginByName !== 'function') {
        return null;
    }
    return storage.getPluginByName('TabbedPane');
}

function getSelectedContextId(tabbedPane) {
    if (tabbedPane != null && typeof tabbedPane.getSelectedTabId === 'function') {
        return tabbedPane.getSelectedTabId();
    }
    return null;
}

function hasContext(tabbedPane, contextId) {
    if (typeof contextId !== 'string' || contextId.length < 1 || tabbedPane == null) {
        return false;
    }

    if (typeof tabbedPane.getTabById === 'function') {
        return tabbedPane.getTabById(contextId) != null;
    }

    if (typeof tabbedPane.getTabDescriptors === 'function') {
        let descriptors = tabbedPane.getTabDescriptors();
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i] != null && descriptors[i].contextId === contextId) {
                return true;
            }
        }
    }

    return false;
}

function pruneMacroAliases(state, tabbedPane) {
    Array.from(state.contextIdByAlias.entries()).forEach(function ([alias, contextId]) {
        if (hasContext(tabbedPane, contextId)) {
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
    if (typeof alias !== 'string' || alias.length < 1) {
        return;
    }
    if (typeof contextId !== 'string' || contextId.length < 1) {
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
    if (rawBody.meta == null || typeof rawBody.meta !== 'object') {
        rawBody.meta = {};
    }
    if (payloadBody.meta == null || typeof payloadBody.meta !== 'object') {
        payloadBody.meta = {};
    }
    return {
        rawMeta: rawBody.meta,
        payloadMeta: payloadBody.meta
    };
}

function resolveContextIdFromMessage(message) {
    let meta = message != null ? message.meta : null;
    if (meta == null || typeof meta !== 'object') {
        return null;
    }
    if (typeof meta.contextId === 'string' && meta.contextId.length > 0) {
        return meta.contextId;
    }
    if (typeof meta.id === 'string' && meta.id.length > 0) {
        return meta.id;
    }
    if (typeof meta.tabId === 'string' && meta.tabId.length > 0) {
        return meta.tabId;
    }
    return null;
}

function annotateMacroRecord(cfg, record) {
    if (getMode(cfg) !== BUS_RECORDER_MODES.MACRO_RECORD || record.phase !== 'send') {
        return;
    }

    let state = getMacroState(cfg);
    let meta = ensureRecordMeta(record);
    if (meta == null) {
        return;
    }

    if (record.normalizedName === WORKSPACE_OPEN_CONTEXT) {
        let alias = typeof meta.rawMeta.contextAlias === 'string' && meta.rawMeta.contextAlias.length > 0
            ? meta.rawMeta.contextAlias
            : getOpenContextAlias(state);
        meta.rawMeta.contextAlias = alias;
        meta.payloadMeta.contextAlias = alias;
        state.pendingOpenAliases.push(alias);
        return;
    }

    if (record.normalizedName === WORKSPACE_CLOSE_ACTIVE_CONTEXT) {
        meta.rawMeta.contextAlias = ACTIVE_CONTEXT_ALIAS;
        meta.payloadMeta.contextAlias = ACTIVE_CONTEXT_ALIAS;
        return;
    }

    if (record.normalizedName !== WORKSPACE_SELECT_CONTEXT && record.normalizedName !== WORKSPACE_CLOSE_CONTEXT) {
        return;
    }

    let contextId = resolveContextIdFromMessage(getRawBody(record));
    if (contextId == null) {
        return;
    }

    let alias = state.aliasByContextId.get(contextId);
    if (typeof alias === 'string' && alias.length > 0) {
        meta.rawMeta.contextAlias = alias;
        meta.payloadMeta.contextAlias = alias;
    }
}

function syncMacroRecorderState(cfg, message) {
    if (getMode(cfg) !== BUS_RECORDER_MODES.MACRO_RECORD) {
        return;
    }

    let state = getMacroState(cfg);
    let tabbedPane = getTabbedPane(resolveRecorderBus(cfg));
    if (tabbedPane == null) {
        return;
    }

    pruneMacroAliases(state, tabbedPane);

    if (message != null && message.name === WORKSPACE_OPEN_CONTEXT) {
        let alias = state.pendingOpenAliases.shift() || getOpenContextAlias(state);
        bindContextAlias(state, alias, getSelectedContextId(tabbedPane));
    }

    pruneMacroAliases(state, tabbedPane);
    state.activeContextId = getSelectedContextId(tabbedPane);
    if (state.lastOpenedAlias == null && state.activeContextId != null) {
        let alias = state.aliasByContextId.get(state.activeContextId);
        if (typeof alias === 'string' && alias.length > 0) {
            state.lastOpenedAlias = alias;
        }
    }
}

function trimLog(cfg, log) {
    let max = Number.isInteger(cfg.max) ? cfg.max : 1000;
    if (max <= 0) {
        return;
    }
    if (log.length > max) {
        log.splice(0, log.length - max);
    }
}

function shouldRecordPhase(cfg, phase) {
    if (!Array.isArray(cfg.phases) || cfg.phases.length === 0) {
        return phase === 'send';
    }
    return cfg.phases.includes(phase);
}

function shouldRecordClassification(cfg, classification) {
    let mode = getMode(cfg);

    if (mode === BUS_RECORDER_MODES.TRACE_ALL_BUS) {
        if (classification.classCode === 'H') {
            return cfg.includeRemote === true;
        }
        return classification.channel === 'bus';
    }

    if (mode === BUS_RECORDER_MODES.TRACE_DOMAIN) {
        if (classification.classCode === 'G') {
            return true;
        }
        return cfg.includePlatformUi === true && classification.classCode === 'F' && isPlatformUiToggle(classification.normalizedName);
    }

    if (mode === BUS_RECORDER_MODES.MACRO_RECORD) {
        return getAllowlist(cfg).has(classification.normalizedName);
    }

    if (mode === BUS_RECORDER_MODES.TRANSPORT_DEBUG) {
        return classification.classCode === 'H';
    }

    return false;
}

function isReplayable(cfg, classification) {
    return getAllowlist(cfg).has(classification.normalizedName);
}

function buildRecord(cfg, phase, payload) {
    let classification = phase === 'send'
        ? classifyBusEnvelope(payload)
        : classifyBusMessage(payload);

    let record = {
        ts: Date.now(),
        mode: getMode(cfg),
        phase: phase,
        channel: classification.channel,
        head: classification.head,
        normalizedName: classification.normalizedName,
        classCode: classification.classCode,
        className: classification.className,
        frameworkOwned: classification.frameworkOwned,
        recordable: true,
        replayable: isReplayable(cfg, classification),
        raw: phase === 'send' ? cloneValue(payload) : undefined,
        payload: cloneValue(payload)
    };

    annotateMacroRecord(cfg, record);
    return record;
}

function emit(phase, payload) {
    let cfg = getConfig();
    if (cfg == null) {
        return;
    }

    if (!shouldRecordPhase(cfg, phase)) {
        return;
    }

    let record = buildRecord(cfg, phase, payload);
    if (!shouldRecordClassification(cfg, record)) {
        return;
    }

    if (cfg.store !== false) {
        let log = getLog(cfg);
        log.push(record);
        trimLog(cfg, log);
    }

    if (cfg.console === true) {
        console.log('[BusRecorder]', record.mode, record.phase, record.normalizedName, record);
    }

    if (typeof cfg.onRecord === 'function') {
        cfg.onRecord(record);
    }
}

export function recordBusSend(event) {
    emit('send', event);
}

export function recordBusDispatch(message) {
    emit('dispatch', message);
}

export function syncBusDispatchState(message) {
    let cfg = getConfig();
    if (cfg == null) {
        return;
    }
    syncMacroRecorderState(cfg, message);
}

export {
    ACTIVE_CONTEXT_ALIAS,
    LAST_OPENED_CONTEXT_ALIAS,
    OPEN_CONTEXT_ALIAS_PREFIX
} from "./WorkspaceReplayAliases";
