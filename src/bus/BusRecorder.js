import {WORKSPACE_OPEN_CONTEXT, WORKSPACE_SELECT_CONTEXT} from "../components/WorkspaceIntentNames";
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
    let key = typeof cfg.logKey === 'string' && cfg.logKey.length > 0 ? cfg.logKey : '__CH_BUS_RECORDER_LOG__';
    if (!Array.isArray(globalThis[key])) {
        globalThis[key] = [];
    }
    return globalThis[key];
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

    return {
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
