import {classifyBusEnvelope, classifyBusMessage, isPlatformUiPlacementMessage} from "./BusMessageClassifier";
import {
    createBusMessageCausalityKey,
    resolveBusMessageCausality
} from "./BusMessageCausality";
import {createBusMessageFilterDecision} from "./BusMessageFilterDecision";
import {createBusMessageSemanticDecision} from "./BusMessageSemanticPolicy";
import {createBusRecordableFamilyDecision} from "./BusRecordableFamilyPolicy";
import {applyReplayPolicyDefaults} from "./ReplayPolicyConfig";
import {resolveReplayContributionRegistry} from "./ReplayContributionRegistry";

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

function getRecorderContributionRegistry(cfg, context = {}) {
    let source = cfg != null && typeof cfg === "object" ? cfg : {};
    if (source.replayContributionRegistry != null || Array.isArray(source.replayPolicyPacks)) {
        return resolveReplayContributionRegistry(source);
    }

    let bus = resolveRecorderBus(source, context);
    if (bus != null && typeof bus.getReplayContributionRegistry === "function") {
        let registry = bus.getReplayContributionRegistry();
        if (registry != null) {
            return registry;
        }
    }

    return resolveReplayContributionRegistry(source);
}

function getAllowlist(cfg, context = {}) {
    let source = cfg != null && typeof cfg === "object" ? cfg : {};
    let allowlist = Array.isArray(source.allow) && source.allow.length > 0
        ? source.allow
        : getRecorderContributionRegistry(source, context).getDefaultMacroRecordAllowlist({
            cfg: source,
            bus: resolveRecorderBus(source, context)
        });
    return new Set(allowlist);
}

function getConfiguredSet(cfg, key) {
    let source = cfg != null && typeof cfg === "object" ? cfg : {};
    let values = Array.isArray(source[key]) ? source[key] : [];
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
    return typeof cfg.logKey === "string" && cfg.logKey.length > 0 ? cfg.logKey : "__YM_BUS_RECORDER_LOG__";
}

function getContributionStateKey(cfg) {
    return typeof cfg.contributionStateKey === "string" && cfg.contributionStateKey.length > 0
        ? cfg.contributionStateKey
        : "__YM_BUS_RECORDER_CONTRIBUTIONS__";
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
    let registry = getRecorderContributionRegistry(cfg, context);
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
    let currentRegistry = getRecorderContributionRegistry(cfg, context);
    let hasBusContributionState = currentBus != null
        && typeof currentBus.getRecorderContributionState === "function"
        && typeof currentBus.setRecorderContributionState === "function";
    let runtime = hasBusContributionState ? null : getLocalRecorderRuntime(cfg);
    let state = hasBusContributionState
        ? currentBus.getRecorderContributionState(key)
        : runtime.contributionStates.get(key);

    if (state == null ||
        typeof state !== "object" ||
        state.mode !== getMode(cfg) ||
        state.logKey !== getLogKey(cfg) ||
        state.bus !== currentBus ||
        state.registry !== currentRegistry) {
        state = createRecorderContributionState(cfg, context);
        if (hasBusContributionState) {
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

function createRecorderDecision(ok, reason = null, classification = {}, {
    mode = null,
    semanticDecision = null,
    familyDecision = null,
    filterDecision = null
} = {}) {
    return {
        ok: ok,
        reason: reason,
        mode: mode,
        channel: classification.channel,
        classCode: classification.classCode,
        className: classification.className,
        frameworkOwned: classification.frameworkOwned,
        semanticDecision: semanticDecision,
        familyDecision: familyDecision,
        filterDecision: filterDecision
    };
}

function createRecordableFamilyDecision(cfg, classification, mode) {
    return createBusRecordableFamilyDecision(classification, {
        mode: mode,
        profile: cfg.recordableProfile,
        recordableFamilies: cfg.recordableFamilies
    });
}

function createEffectiveRecorderConfig(cfg, context = {}) {
    let source = cfg != null && typeof cfg === "object" ? cfg : {};
    let bus = resolveRecorderBus(source, context);
    let registry = getRecorderContributionRegistry(source, context);
    let contributionPolicy = registry != null && typeof registry.getRecorderPolicyConfig === "function"
        ? registry.getRecorderPolicyConfig({
            cfg: source,
            bus: bus
        })
        : null;
    return applyReplayPolicyDefaults(source, contributionPolicy);
}

function createDescriptorFilterDecision(cfg, classification, {
    allowedByName = null,
    requirePositiveMatch = false
} = {}) {
    return createBusMessageFilterDecision(classification, {
        allowedByName,
        allowFamilies: getConfiguredSet(cfg, "allowFamilies"),
        allowRooms: getConfiguredSet(cfg, "allowRooms"),
        excludeNames: getConfiguredSet(cfg, "excludeNames"),
        excludeFamilies: getConfiguredSet(cfg, "excludeFamilies"),
        excludeRooms: getConfiguredSet(cfg, "excludeRooms"),
        requirePositiveMatch: requirePositiveMatch
    });
}

function createFilteredRecorderDecision(cfg, classification, mode, filterOptions = {}) {
    let semanticDecision = createBusMessageSemanticDecision(classification, {
        includeTransient: cfg.includeTransient === true
    });
    if (!semanticDecision.ok) {
        return createRecorderDecision(false, semanticDecision.reason, classification, {
            mode,
            semanticDecision
        });
    }

    let familyDecision = createRecordableFamilyDecision(cfg, classification, mode);
    if (!familyDecision.ok) {
        return createRecorderDecision(false, familyDecision.reason, classification, {
            mode,
            semanticDecision,
            familyDecision
        });
    }

    let filterDecision = createDescriptorFilterDecision(cfg, classification, filterOptions);
    return createRecorderDecision(filterDecision.ok, filterDecision.ok ? null : "filter-blocked", classification, {
        mode,
        semanticDecision,
        familyDecision,
        filterDecision
    });
}

export function createBusRecorderDecision(cfg, classification, context = {}) {
    let source = createEffectiveRecorderConfig(cfg, context);
    let descriptor = classification != null && typeof classification === "object" ? classification : {};
    let mode = getMode(source);
    let allowedByName = getAllowlist(source, context);

    if (mode === BUS_RECORDER_MODES.TRACE_ALL_BUS) {
        if (descriptor.classCode === "H") {
            if (source.includeRemote !== true) {
                return createRecorderDecision(false, "remote-disabled", descriptor, {mode});
            }
            return createFilteredRecorderDecision(source, descriptor, mode, {
                allowedByName
            });
        }
        if (descriptor.channel !== "bus") {
            return createRecorderDecision(false, "non-bus-channel", descriptor, {mode});
        }
        return createFilteredRecorderDecision(source, descriptor, mode);
    }

    if (mode === BUS_RECORDER_MODES.TRACE_DOMAIN) {
        if (descriptor.classCode === "G") {
            return createFilteredRecorderDecision(source, descriptor, mode);
        }
        if (descriptor.classCode !== "F") {
            return createRecorderDecision(false, "non-domain-class", descriptor, {mode});
        }
        if (source.includePlatformUi !== true) {
            return createRecorderDecision(false, "platform-ui-disabled", descriptor, {mode});
        }
        if (!isPlatformUiPlacementMessage(descriptor.normalizedName)) {
            return createRecorderDecision(false, "platform-ui-not-placement", descriptor, {mode});
        }
        return createFilteredRecorderDecision(source, descriptor, mode);
    }

    if (mode === BUS_RECORDER_MODES.MACRO_RECORD) {
        return createFilteredRecorderDecision(source, descriptor, mode, {
            allowedByName,
            requirePositiveMatch: true
        });
    }

    if (mode === BUS_RECORDER_MODES.TRANSPORT_DEBUG) {
        if (descriptor.classCode !== "H") {
            return createRecorderDecision(false, "non-transport-class", descriptor, {mode});
        }
        return createFilteredRecorderDecision(source, descriptor, mode);
    }

    return createRecorderDecision(false, "unsupported-mode", descriptor, {mode});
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
    return createBusMessageFilterDecision(classification, {
        allowedByName,
        allowFamilies,
        allowRooms,
        excludeNames,
        excludeFamilies,
        excludeRooms,
        requirePositiveMatch
    }).ok;
}

function isReplayable(cfg, classification, context = {}) {
    let semanticDecision = createBusMessageSemanticDecision(classification, {
        includeTransient: cfg.includeTransient === true
    });
    if (!semanticDecision.ok) {
        return false;
    }

    return passesDescriptorFilters(classification, {
        allowedByName: getAllowlist(cfg, context),
        allowFamilies: getConfiguredSet(cfg, "allowFamilies"),
        allowRooms: getConfiguredSet(cfg, "allowRooms"),
        excludeNames: getConfiguredSet(cfg, "excludeNames"),
        excludeFamilies: getConfiguredSet(cfg, "excludeFamilies"),
        excludeRooms: getConfiguredSet(cfg, "excludeRooms"),
        requirePositiveMatch: true
    });
}

function buildRecord(cfg, phase, payload, context = {}) {
    let effectiveCfg = createEffectiveRecorderConfig(cfg, context);
    let classification = phase === "send"
        ? classifyBusEnvelope(payload)
        : classifyBusMessage(payload);
    let causality = resolveBusMessageCausality(payload);
    let recordDecision = createBusRecorderDecision(effectiveCfg, classification, context);

    let record = {
        ts: Date.now(),
        mode: getMode(effectiveCfg),
        phase: phase,
        channel: classification.channel,
        head: classification.head,
        normalizedName: classification.normalizedName,
        family: classification.family,
        room: classification.room,
        semanticKind: classification.semanticKind,
        transient: classification.transient === true,
        classCode: classification.classCode,
        className: classification.className,
        frameworkOwned: classification.frameworkOwned,
        causality: causality,
        causalityKey: createBusMessageCausalityKey(payload, classification),
        recordable: recordDecision.ok,
        recordDecision: recordDecision,
        replayable: isReplayable(effectiveCfg, classification, context),
        raw: phase === "send" ? cloneValue(payload) : undefined,
        payload: cloneValue(payload)
    };

    getRecorderContributionSession(cfg, context).annotateRecord(record);
    return record;
}

function emit(phase, payload, context = {}) {
    context?.bus?.notifyMessageObservers?.(phase, payload);
    let cfg = resolveContextConfig(context);
    if (cfg == null) {
        return;
    }

    if (!shouldRecordPhase(cfg, phase)) {
        return;
    }

    let record = buildRecord(cfg, phase, payload, context);
    if (record.recordDecision == null || record.recordDecision.ok !== true) {
        if (typeof cfg.onSkip === "function") {
            cfg.onSkip(record);
        }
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
