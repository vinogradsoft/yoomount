import {normalizePluginRuntimeTarget} from "../bus/PluginRuntimeTarget";

function resolveRuntime(getRuntime = null) {
    if (typeof getRuntime !== "function") {
        return null;
    }

    let runtime = getRuntime();
    return runtime != null && typeof runtime === "object" ? runtime : null;
}

function resolveBus(getRuntime = null) {
    let runtime = resolveRuntime(getRuntime);
    return runtime != null && runtime.bus != null ? runtime.bus : null;
}

function resolveInspector(getRuntime = null) {
    let bus = resolveBus(getRuntime);
    return bus != null && typeof bus.getDeferredEndpointInspector === "function"
        ? bus.getDeferredEndpointInspector()
        : null;
}

function callInspectorMethod(inspector, methodName, args = [], fallback = null) {
    if (inspector != null && typeof inspector[methodName] === "function") {
        return inspector[methodName](...args);
    }
    return fallback;
}

function isAmbiguousDeferredRef(inspector, ref = null) {
    let target = normalizePluginRuntimeTarget(ref);
    if (target == null || target.pluginId == null || target.instanceId != null) {
        return false;
    }

    return callInspectorMethod(inspector, "listByPluginId", [target.pluginId], []).length > 1;
}

export function createDeferredDebugApi(getRuntime = null) {
    return {
        getRuntime() {
            return resolveRuntime(getRuntime);
        },
        getBus() {
            return resolveBus(getRuntime);
        },
        getInspector() {
            return resolveInspector(getRuntime);
        },
        list() {
            return callInspectorMethod(this.getInspector(), "list", [], []);
        },
        getByPluginId(pluginId) {
            if (isAmbiguousDeferredRef(this.getInspector(), pluginId)) {
                return null;
            }

            return callInspectorMethod(this.getInspector(), "getByPluginId", [pluginId], null);
        },
        listByPluginId(pluginId) {
            return callInspectorMethod(this.getInspector(), "listByPluginId", [pluginId], []);
        },
        getByInstanceId(instanceId) {
            return callInspectorMethod(this.getInspector(), "getByInstanceId", [instanceId], null);
        },
        getBufferedSummary(ref) {
            if (isAmbiguousDeferredRef(this.getInspector(), ref)) {
                return null;
            }

            return callInspectorMethod(this.getInspector(), "getBufferedSummary", [ref], null);
        },
        getBufferedMessages(ref, options = {}) {
            if (isAmbiguousDeferredRef(this.getInspector(), ref)) {
                return [];
            }

            return callInspectorMethod(this.getInspector(), "getBufferedMessages", [ref, options], []);
        },
        getTransitions(ref) {
            if (isAmbiguousDeferredRef(this.getInspector(), ref)) {
                return [];
            }

            return callInspectorMethod(this.getInspector(), "getTransitions", [ref], []);
        },
        getMessageDiagnostics(ref) {
            if (isAmbiguousDeferredRef(this.getInspector(), ref)) {
                return {};
            }

            return callInspectorMethod(this.getInspector(), "getMessageDiagnostics", [ref], {});
        },
        getRequirementDiagnostics(ref) {
            if (isAmbiguousDeferredRef(this.getInspector(), ref)) {
                return null;
            }

            return callInspectorMethod(this.getInspector(), "getRequirementDiagnostics", [ref], null);
        },
        getActivationDiagnostics(ref) {
            if (isAmbiguousDeferredRef(this.getInspector(), ref)) {
                return null;
            }

            return callInspectorMethod(this.getInspector(), "getActivationDiagnostics", [ref], null);
        },
        listActivationIssues(options = {}) {
            return callInspectorMethod(this.getInspector(), "listActivationIssues", [options], []);
        },
        listRequirementIssues(options = {}) {
            return callInspectorMethod(this.getInspector(), "listRequirementIssues", [options], []);
        },
        getHealth(options = {}) {
            return callInspectorMethod(this.getInspector(), "getHealth", [options], null);
        },
        subscribe(listener) {
            return callInspectorMethod(this.getInspector(), "subscribe", [listener], null);
        },
        unsubscribe(listener) {
            return callInspectorMethod(this.getInspector(), "unsubscribe", [listener], false);
        }
    };
}

export function syncDeferredDebugApi(target = globalThis, getRuntime = null) {
    if (typeof target === "undefined" || target == null) {
        return null;
    }

    let root = target.__CH_BOOTSTRAP_DEBUG__;
    if (root == null || typeof root !== "object") {
        return null;
    }

    let bus = resolveBus(getRuntime);
    if (bus == null) {
        delete root.deferred;
        return null;
    }

    let api = createDeferredDebugApi(getRuntime);
    root.deferred = api;
    return api;
}
