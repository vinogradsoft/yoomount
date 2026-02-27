function getConfig() {
    if (typeof globalThis === 'undefined') {
        return null;
    }

    let cfg = globalThis.__CH_BUS_TRACE__;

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

function matchesFilter(cfg, entry) {
    if (entry.name === 'remote' && cfg.includeRemote !== true) {
        return false;
    }

    if (Array.isArray(cfg.phases) && cfg.phases.length > 0 && !cfg.phases.includes(entry.phase)) {
        return false;
    }

    let hasNameFilters = Array.isArray(cfg.only) && cfg.only.length > 0;
    let hasPrefixFilters = Array.isArray(cfg.prefixes) && cfg.prefixes.length > 0;

    if (!hasNameFilters && !hasPrefixFilters) {
        return true;
    }

    if (hasNameFilters && cfg.only.includes(entry.name)) {
        return true;
    }

    if (hasPrefixFilters) {
        let max = cfg.prefixes.length;
        for (let i = 0; i < max; i++) {
            let prefix = cfg.prefixes[i];
            if (typeof prefix === 'string' && typeof entry.name === 'string' && entry.name.startsWith(prefix)) {
                return true;
            }
        }
    }

    return false;
}

function cloneValue(value) {
    if (typeof value === 'undefined') {
        return undefined;
    }

    if (typeof structuredClone === 'function') {
        try {
            return structuredClone(value);
        } catch (e) {
        }
    }

    try {
        return JSON.parse(JSON.stringify(value));
    } catch (e) {
        return value;
    }
}

function getLog(cfg) {
    let key = typeof cfg.logKey === 'string' && cfg.logKey.length > 0 ? cfg.logKey : '__CH_BUS_TRACE_LOG__';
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

function emit(entry) {
    let cfg = getConfig();
    if (cfg == null) {
        return;
    }

    if (!matchesFilter(cfg, entry)) {
        return;
    }

    if (cfg.store !== false) {
        let log = getLog(cfg);
        log.push(entry);
        trimLog(cfg, log);
    }

    if (cfg.console === true || cfg.console === undefined) {
        console.log('[BusTrace]', entry.phase, entry.name, entry);
    }

    if (typeof cfg.onRecord === 'function') {
        cfg.onRecord(entry);
    }
}

function getNameFromEnvelope(event) {
    if (event == null || typeof event !== 'object') {
        return undefined;
    }

    let body = event.body;

    if (body != null && typeof body === 'object' && typeof body.name === 'string') {
        return body.name;
    }

    if (typeof event.head === 'string') {
        return event.head;
    }

    return undefined;
}

function getNameFromMessage(message) {
    if (message == null || typeof message !== 'object') {
        return undefined;
    }

    if (typeof message.name === 'string') {
        return message.name;
    }

    return undefined;
}

export function traceBusSend(event) {
    let entry = {
        phase: 'send',
        ts: Date.now(),
        head: event != null ? event.head : undefined,
        name: getNameFromEnvelope(event),
        payload: cloneValue(event)
    };

    emit(entry);
}

export function traceBusDispatch(message) {
    let entry = {
        phase: 'dispatch',
        ts: Date.now(),
        name: getNameFromMessage(message),
        payload: cloneValue(message)
    };

    emit(entry);
}

export function traceLifecycleLocal(name, payload) {
    let entry = {
        phase: 'local',
        ts: Date.now(),
        name: name,
        payload: cloneValue(payload)
    };

    emit(entry);
}
