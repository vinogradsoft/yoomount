import {classifyBusEnvelope, classifyBusMessage, isPlatformUiPlacementMessage} from "./BusMessageClassifier";
import {
    createBusMessageCausalityKey,
    resolveBusMessageCausality
} from "./BusMessageCausality";
import {resolveReplayContributionRegistry} from "./ReplayContributionRegistry";
import {matchesRoomSet} from "./RoomPath";

export const BUS_RECORDER_MODES = Object.freeze({
    TRACE_ALL_BUS: "trace-all-bus",
    TRACE_DOMAIN: "trace-domain",
    MACRO_RECORD: "macro-record",
    TRANSPORT_DEBUG: "transport-debug"
});

const LOCAL_RECORDER_RUNTIME = new WeakMap();

function resolveContextConfig(context = {}) {
    if (context != null && context.config != null && typeof context.config === "object") {
        if (context.config.enabled === false) {
            return null;
        }
        return context.config;
    }

    let bus = context != null ? context.bus : null;
    if (bus != null && typeof bus.getRecorderConfig === "function") {
        let cfg = bus.getRecorderConfig();
        if (cfg == null || cfg.enabled === false) {
            return null;
        }
        return cfg;
    }

    return null;
}

function cloneValue(value) {
    if (typeof value === "undefined") {
        return undefined;
    }

    if (typeof structuredClone === "function") {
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
    if (typeof cfg.mode === "string" && cfg.mode.length > 0) {
        return cfg.mode;
    }
    return BUS_RECORDER_MODES.TRACE_ALL_BUS;
}

function getRecorderContributionRegistry(cfg) {
    return resolveReplayContributionRegistry(cfg);
}

function getAllowlist(cfg) {
    let allowlist = Array.isArray(cfg.allow) && cfg.allow.length > 0
        ? cfg.allow
        : getRecorderContributionRegistry(cfg).getDefaultMacroRecordAllowlist();
    return new Set(allowlist);
}

function getConfiguredSet(cfg, key) {
    let values = Array.isArray(cfg[key]) ? cfg[key] : [];
    let normalized = values.filter((value) => typeof value === "string" && value.length > 0);
    return new Set(normalized);
}

function getLocalRecorderRuntime(cfg) {
    if (cfg == null || typeof cfg !== "object") {
        return {
            logs: new Map(),
            contributionStates: new Map()
        };
    }

    if (!LOCAL_RECORDER_RUNTIME.has(cfg)) {
        LOCAL_RECORDER_RUNTIME.set(cfg, {
            logs: new Map(),
            contributionStates: new Map()
        });
    }

    return LOCAL_RECORDER_RUNTIME.get(cfg);
}

function getLog(cfg, context = {}) {
    let key = getLogKey(cfg);
    let bus = resolveRecorderBus(cfg, context);

    if (bus != null && typeof bus.ensureRecordReplayLog === "function") {
        return bus.ensureRecordReplayLog(key);
    }

    let runtime = getLocalRecorderRuntime(cfg);
    if (!runtime.logs.has(key)) {
        runtime.logs.set(key, []);
    }

    return runtime.logs.get(key);
}

function getLogKey(cfg) {
    return typeof cfg.logKey === "string" && cfg.logKey.length > 0 ? cfg.logKey : "__CH_BUS_RECORDER_LOG__";
}

function getContributionStateKey(cfg) {
    return typeof cfg.contributionStateKey === "string" && cfg.contributionStateKey.length > 0
        ? cfg.contributionStateKey
        : "__CH_BUS_RECORDER_CONTRIBUTIONS__";
}

function resolveRecorderBus(cfg, context = {}) {
    if (typeof cfg.getBus === "function") {
        return cfg.getBus() || null;
    }
    if (cfg.bus != null) {
        return cfg.bus;
    }
    if (context != null && context.bus != null) {
        return context.bus;
    }
    return null;
}

function createRecorderContributionState(cfg, context = {}) {
    let registry = getRecorderContributionRegistry(cfg);
    let bus = resolveRecorderBus(cfg, context);

    return {
        mode: getMode(cfg),
        logKey: getLogKey(cfg),
        registry: registry,
        bus: bus,
        session: registry.createRecorderSession({
            cfg: {
                ...cfg,
                mode: getMode(cfg)
            },
            bus: bus
        })
    };
}

function getRecorderContributionSession(cfg, context = {}) {
    let key = getContributionStateKey(cfg);
    let currentBus = resolveRecorderBus(cfg, context);
    let currentRegistry = getRecorderContributionRegistry(cfg);
    let runtime = currentBus == null ? getLocalRecorderRuntime(cfg) : null;
    let state = currentBus != null && typeof currentBus.getRecorderContributionState === "function"
        ? currentBus.getRecorderContributionState(key)
        : runtime.contributionStates.get(key);

    if (state == null ||
        typeof state !== "object" ||
        state.mode !== getMode(cfg) ||
        state.logKey !== getLogKey(cfg) ||
        state.bus !== currentBus ||
        state.registry !== currentRegistry) {
        state = createRecorderContributionState(cfg, context);
        if (currentBus != null && typeof currentBus.setRecorderContributionState === "function") {
            currentBus.setRecorderContributionState(key, state);
        } else {
            runtime.contributionStates.set(key, state);
        }
    }

    return state.session;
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
        return phase === "send";
    }
    return cfg.phases.includes(phase);
}

function shouldRecordClassification(cfg, classification) {
    let mode = getMode(cfg);
    let allowedByName = getAllowlist(cfg);
    let allowFamilies = getConfiguredSet(cfg, "allowFamilies");
    let allowRooms = getConfiguredSet(cfg, "allowRooms");
    let excludeNames = getConfiguredSet(cfg, "excludeNames");
    let excludeFamilies = getConfiguredSet(cfg, "excludeFamilies");
    let excludeRooms = getConfiguredSet(cfg, "excludeRooms");

    if (mode === BUS_RECORDER_MODES.TRACE_ALL_BUS) {
        if (classification.classCode === "H") {
            return cfg.includeRemote === true
                && passesDescriptorFilters(classification, {
                    allowedByName,
                    allowFamilies,
                    allowRooms,
                    excludeNames,
                    excludeFamilies,
                    excludeRooms
                });
        }
        return classification.channel === "bus"
            && passesDescriptorFilters(classification, {
                allowedByName: null,
                allowFamilies,
                allowRooms,
                excludeNames,
                excludeFamilies,
                excludeRooms
            });
    }

    if (mode === BUS_RECORDER_MODES.TRACE_DOMAIN) {
        if (classification.classCode === "G") {
            return passesDescriptorFilters(classification, {
                allowedByName: null,
                allowFamilies,
                allowRooms,
                excludeNames,
                excludeFamilies,
                excludeRooms
            });
        }
        return cfg.includePlatformUi === true
            && classification.classCode === "F"
            && isPlatformUiPlacementMessage(classification.normalizedName)
            && passesDescriptorFilters(classification, {
                allowedByName: null,
                allowFamilies,
                allowRooms,
                excludeNames,
                excludeFamilies,
                excludeRooms
            });
    }

    if (mode === BUS_RECORDER_MODES.MACRO_RECORD) {
        return passesDescriptorFilters(classification, {
            allowedByName,
            allowFamilies,
            allowRooms,
            excludeNames,
            excludeFamilies,
            excludeRooms,
            requirePositiveMatch: true
        });
    }

    if (mode === BUS_RECORDER_MODES.TRANSPORT_DEBUG) {
        return classification.classCode === "H"
            && passesDescriptorFilters(classification, {
                allowedByName: null,
                allowFamilies,
                allowRooms,
                excludeNames,
                excludeFamilies,
                excludeRooms
            });
    }

    return false;
}

function isReplayable(cfg, classification) {
    return passesDescriptorFilters(classification, {
        allowedByName: getAllowlist(cfg),
        allowFamilies: getConfiguredSet(cfg, "allowFamilies"),
        allowRooms: getConfiguredSet(cfg, "allowRooms"),
        excludeNames: getConfiguredSet(cfg, "excludeNames"),
        excludeFamilies: getConfiguredSet(cfg, "excludeFamilies"),
        excludeRooms: getConfiguredSet(cfg, "excludeRooms"),
        requirePositiveMatch: true
    });
}

function passesDescriptorFilters(classification, {
    allowedByName = null,
    allowFamilies = null,
    allowRooms = null,
    excludeNames = null,
    excludeFamilies = null,
    excludeRooms = null,
    requirePositiveMatch = false
} = {}) {
    let matchedPositive = requirePositiveMatch !== true;

    if (allowedByName instanceof Set
        && allowedByName.size > 0) {
        if (!allowedByName.has(classification.normalizedName)) {
            return false;
        }
        matchedPositive = true;
    }

    if (allowFamilies instanceof Set
        && allowFamilies.size > 0) {
        if (!allowFamilies.has(classification.family)) {
            return false;
        }
        matchedPositive = true;
    }

    if (allowRooms instanceof Set && allowRooms.size > 0) {
        if (!matchesRoomSet(classification.room, allowRooms)) {
            return false;
        }
        matchedPositive = true;
    }

    if (excludeNames instanceof Set && excludeNames.has(classification.normalizedName)) {
        return false;
    }

    if (excludeFamilies instanceof Set && excludeFamilies.has(classification.family)) {
        return false;
    }

    if (matchesRoomSet(classification.room, excludeRooms)) {
        return false;
    }

    return matchedPositive;
}

function buildRecord(cfg, phase, payload, context = {}) {
    let classification = phase === "send"
        ? classifyBusEnvelope(payload)
        : classifyBusMessage(payload);
    let causality = resolveBusMessageCausality(payload);

    let record = {
        ts: Date.now(),
        mode: getMode(cfg),
        phase: phase,
        channel: classification.channel,
        head: classification.head,
        normalizedName: classification.normalizedName,
        family: classification.family,
        room: classification.room,
        classCode: classification.classCode,
        className: classification.className,
        frameworkOwned: classification.frameworkOwned,
        causality: causality,
        causalityKey: createBusMessageCausalityKey(payload, classification),
        recordable: true,
        replayable: isReplayable(cfg, classification),
        raw: phase === "send" ? cloneValue(payload) : undefined,
        payload: cloneValue(payload)
    };

    getRecorderContributionSession(cfg, context).annotateRecord(record);
    return record;
}

function emit(phase, payload, context = {}) {
    let cfg = resolveContextConfig(context);
    if (cfg == null) {
        return;
    }

    if (!shouldRecordPhase(cfg, phase)) {
        return;
    }

    let record = buildRecord(cfg, phase, payload, context);
    if (!shouldRecordClassification(cfg, record)) {
        return;
    }

    if (cfg.store !== false) {
        let log = getLog(cfg, context);
        log.push(record);
        trimLog(cfg, log);
    }

    if (cfg.console === true) {
        console.log("[BusRecorder]", record.mode, record.phase, record.normalizedName, record);
    }

    if (typeof cfg.onRecord === "function") {
        cfg.onRecord(record);
    }
}

export function recordBusSend(event, context = {}) {
    emit("send", event, context);
}

export function recordBusDispatch(message, context = {}) {
    emit("dispatch", message, context);
}

export function syncBusDispatchState(message, context = {}) {
    let cfg = resolveContextConfig(context);
    if (cfg == null) {
        return;
    }
    getRecorderContributionSession(cfg, context).syncDispatchState(message);
}
