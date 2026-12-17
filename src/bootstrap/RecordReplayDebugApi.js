import {
    createBusReplayPolicyDiagnostics,
    createBusReplayPreflight,
    replayBusRecords
} from "../bus/BusReplay";
import {createBusReplayPreflightSummary} from "../bus/BusReplayPreflightDiagnostics";
import {createBusRecorderSummary} from "../bus/BusRecorderDiagnostics";
import {
    createBusTraceDiagnostics,
    getBusTraceChain
} from "../bus/BusTraceDiagnostics";

function resolveRuntimeBus(getRuntime = null) {
    if (typeof getRuntime !== "function") {
        return null;
    }

    let runtime = getRuntime();
    if (runtime != null && typeof runtime === "object" && runtime.bus != null) {
        return runtime.bus;
    }

    return null;
}

function requireRuntimeBus(getRuntime = null) {
    let bus = resolveRuntimeBus(getRuntime);

    if (bus == null) {
        throw new Error("RecordReplay debug API requires an active runtime bus");
    }

    return bus;
}

function resolveRecorderLog(bus = null, key) {
    return bus != null && typeof bus.getRecordReplayLog === "function"
        ? bus.getRecordReplayLog(key)
        : null;
}

export function createRecordReplayDebugApi(getRuntime = null) {
    return {
        getBus() {
            return resolveRuntimeBus(getRuntime);
        },
        getDebugConfig() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getRecordReplayDebugConfig === "function"
                ? bus.getRecordReplayDebugConfig()
                : null;
        },
        getRecorderConfig() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getRecorderConfig === "function"
                ? bus.getRecorderConfig()
                : null;
        },
        getReplayConfig() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getReplayConfig === "function"
                ? bus.getReplayConfig()
                : null;
        },
        getReplayContributionRegistry() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getReplayContributionRegistry === "function"
                ? bus.getReplayContributionRegistry()
                : null;
        },
        getReplayPolicyDiagnostics(options = {}) {
            return createBusReplayPolicyDiagnostics(requireRuntimeBus(getRuntime), options);
        },
        getRecorderLog(key) {
            return resolveRecorderLog(resolveRuntimeBus(getRuntime), key);
        },
        getRecorderLogs() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getRecordReplayLogs === "function"
                ? bus.getRecordReplayLogs()
                : new Map();
        },
        getRecorderSummary(key, skipped = []) {
            let records = resolveRecorderLog(resolveRuntimeBus(getRuntime), key);
            return createBusRecorderSummary(records, skipped);
        },
        getTraceDiagnostics(key) {
            let records = resolveRecorderLog(resolveRuntimeBus(getRuntime), key);
            return createBusTraceDiagnostics(records);
        },
        getTraceChain(correlationId, key) {
            let records = resolveRecorderLog(resolveRuntimeBus(getRuntime), key);
            return getBusTraceChain(records, correlationId);
        },
        getRecorderPreflight(key, options = {}) {
            let bus = requireRuntimeBus(getRuntime);
            return createBusReplayPreflight(bus, resolveRecorderLog(bus, key), options);
        },
        getRecorderPreflightSummary(key, options = {}) {
            let bus = requireRuntimeBus(getRuntime);
            return createBusReplayPreflightSummary(
                createBusReplayPreflight(bus, resolveRecorderLog(bus, key), options)
            );
        },
        createPreflight(records, options = {}) {
            return createBusReplayPreflight(requireRuntimeBus(getRuntime), records, options);
        },
        createPreflightSummary(records, options = {}) {
            return createBusReplayPreflightSummary(
                createBusReplayPreflight(requireRuntimeBus(getRuntime), records, options)
            );
        },
        getRemapDiagnostics(records, options = {}) {
            return createBusReplayPreflight(requireRuntimeBus(getRuntime), records, options).remapDiagnostics;
        },
        replay(records, options = {}) {
            return replayBusRecords(requireRuntimeBus(getRuntime), records, options);
        }
    };
}

export function syncRecordReplayDebugApi(target = globalThis, getRuntime = null) {
    if (typeof target === "undefined" || target == null) {
        return null;
    }

    let root = target.__YM_BOOTSTRAP_DEBUG__;
    if (root == null || typeof root !== "object") {
        return null;
    }

    let bus = resolveRuntimeBus(getRuntime);
    let debugConfig = bus != null && typeof bus.getRecordReplayDebugConfig === "function"
        ? bus.getRecordReplayDebugConfig()
        : null;
    let enabled = debugConfig != null && debugConfig.enabled === true;

    if (!enabled) {
        delete root.recordReplay;
        return null;
    }

    let api = createRecordReplayDebugApi(getRuntime);
    root.recordReplay = api;
    return api;
}
