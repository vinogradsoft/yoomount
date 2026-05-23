import {createBusReplayPreflight, replayBusRecords} from "../bus/BusReplay";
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
        getRecorderLog(key) {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getRecordReplayLog === "function"
                ? bus.getRecordReplayLog(key)
                : null;
        },
        getRecorderLogs() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getRecordReplayLogs === "function"
                ? bus.getRecordReplayLogs()
                : new Map();
        },
        getRecorderSummary(key, skipped = []) {
            let bus = resolveRuntimeBus(getRuntime);
            let records = bus != null && typeof bus.getRecordReplayLog === "function"
                ? bus.getRecordReplayLog(key)
                : null;
            return createBusRecorderSummary(records, skipped);
        },
        getTraceDiagnostics(key) {
            let bus = resolveRuntimeBus(getRuntime);
            let records = bus != null && typeof bus.getRecordReplayLog === "function"
                ? bus.getRecordReplayLog(key)
                : null;
            return createBusTraceDiagnostics(records);
        },
        getTraceChain(correlationId, key) {
            let bus = resolveRuntimeBus(getRuntime);
            let records = bus != null && typeof bus.getRecordReplayLog === "function"
                ? bus.getRecordReplayLog(key)
                : null;
            return getBusTraceChain(records, correlationId);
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

    let root = target.__CH_BOOTSTRAP_DEBUG__;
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
