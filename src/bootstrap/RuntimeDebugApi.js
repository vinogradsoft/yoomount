import {diagnosePluginAssemblyConfig} from "./PluginAssemblyConfig";
import {diagnoseRuntimeLayoutConfig} from "./RuntimeLayoutConfig";
import {diagnoseRuntimeThemeConfig} from "./RuntimeThemeConfig";
import {
    hasMultiplePluginAssemblyEntries,
    hasMultiplePluginDefinitions,
    isAmbiguousPluginReference
} from "./PluginDebugReferenceGuards";
import {
    createRuntimeComponentTreeDiagnostics,
    createRuntimeComponentTreeRows,
    createRuntimeDndTemplateDiagnostics,
    createRuntimeDndTemplateRows,
    createRuntimeRoomMapDiagnostics,
    createRuntimeRoomMapRows
} from "./RuntimeRoomMapDiagnostics";
import {createBusMessageDiagnostics} from "../bus/BusMessageDiagnostics";
import {createRoutingHealthDiagnostics} from "./RuntimeRoutingHealth";
import {createBusReplayPolicyDiagnostics} from "../bus/BusReplay";

function resolveRuntime(getRuntime = null) {
    if (typeof getRuntime !== "function") {
        return null;
    }

    let runtime = getRuntime();
    return runtime != null && typeof runtime === "object" ? runtime : null;
}

function resolveRuntimeBus(getRuntime = null) {
    let runtime = resolveRuntime(getRuntime);
    return runtime != null && runtime.bus != null ? runtime.bus : null;
}

function requireRuntimeBus(getRuntime = null) {
    let bus = resolveRuntimeBus(getRuntime);

    if (bus == null) {
        throw new Error("Runtime debug API requires an active runtime bus");
    }

    return bus;
}

function resolvePluginReferenceResolver(getRuntime = null) {
    let bus = resolveRuntimeBus(getRuntime);
    return bus != null && typeof bus.getPluginReferenceResolver === "function"
        ? bus.getPluginReferenceResolver()
        : null;
}

function resolveRuntimeConfig(getRuntime = null) {
    let runtime = resolveRuntime(getRuntime);

    if (runtime != null && runtime.config != null) {
        return runtime.config;
    }

    let frame = runtime != null && runtime.frame != null ? runtime.frame : null;
    return frame != null && typeof frame.getRuntimeConfig === "function"
        ? frame.getRuntimeConfig()
        : null;
}

function resolvePluginAssemblyDiagnostics(getRuntime = null) {
    let config = resolveRuntimeConfig(getRuntime);
    if (config != null && typeof config.getPluginAssemblyDiagnostics === "function") {
        return config.getPluginAssemblyDiagnostics();
    }

    return diagnosePluginAssemblyConfig(config != null && typeof config.getJsonObject === "function"
        ? config.getJsonObject().plugins
        : null);
}

function resolveRuntimeLayoutDiagnostics(getRuntime = null) {
    let config = resolveRuntimeConfig(getRuntime);
    if (config != null && typeof config.getLayoutDiagnostics === "function") {
        return config.getLayoutDiagnostics();
    }

    return diagnoseRuntimeLayoutConfig(config != null && typeof config.getJsonObject === "function"
        ? config.getJsonObject()
        : null);
}

function resolveRuntimeThemeDiagnostics(getRuntime = null) {
    let config = resolveRuntimeConfig(getRuntime);
    if (config != null && typeof config.getThemeDiagnostics === "function") {
        return config.getThemeDiagnostics();
    }

    return diagnoseRuntimeThemeConfig(config != null && typeof config.getJsonObject === "function"
        ? config.getJsonObject()
        : null);
}

function resolveDeferredHealth(getRuntime = null, options = {}) {
    let bus = resolveRuntimeBus(getRuntime);
    let inspector = bus != null && typeof bus.getDeferredEndpointInspector === "function"
        ? bus.getDeferredEndpointInspector()
        : null;
    let deferredOptions = options != null && options.deferred != null ? options.deferred : options;
    return inspector != null && typeof inspector.getHealth === "function"
        ? inspector.getHealth(deferredOptions)
        : null;
}

function resolveCausalityPolicy(getRuntime = null) {
    let bus = resolveRuntimeBus(getRuntime);
    return bus != null && typeof bus.getCausalityPolicy === "function"
        ? bus.getCausalityPolicy()
        : null;
}

function resolveCausalityPolicyDiagnostics(getRuntime = null) {
    let bus = resolveRuntimeBus(getRuntime);
    return bus != null && typeof bus.getCausalityPolicyDiagnostics === "function"
        ? bus.getCausalityPolicyDiagnostics()
        : null;
}

function resolveCausalityPolicyMessageDiagnostics(getRuntime = null, message = null) {
    let bus = resolveRuntimeBus(getRuntime);
    return bus != null && typeof bus.getCausalityPolicyMessageDiagnostics === "function"
        ? bus.getCausalityPolicyMessageDiagnostics(message)
        : null;
}

function resolveReplayPolicyDiagnostics(getRuntime = null, options = {}) {
    return createBusReplayPolicyDiagnostics(resolveRuntimeBus(getRuntime), options);
}

function resolveDispatchErrorLog(getRuntime = null) {
    let bus = resolveRuntimeBus(getRuntime);
    return bus != null && typeof bus.getDispatchErrorLog === "function"
        ? bus.getDispatchErrorLog()
        : [];
}

function resolveRouteDiagnostics(getRuntime = null, message = null) {
    let bus = resolveRuntimeBus(getRuntime);
    let router = bus != null && typeof bus.getMessageRouter === "function"
        ? bus.getMessageRouter()
        : null;
    return router != null && typeof router.getRouteDiagnostics === "function"
        ? router.getRouteDiagnostics(message)
        : null;
}

function resolveRouteTableDiagnostics(getRuntime = null) {
    let bus = resolveRuntimeBus(getRuntime);
    let router = bus != null && typeof bus.getMessageRouter === "function"
        ? bus.getMessageRouter()
        : null;
    return router != null && typeof router.getRouteTableDiagnostics === "function"
        ? router.getRouteTableDiagnostics()
        : null;
}

function resolveRuntimeFrame(getRuntime = null) {
    let runtime = resolveRuntime(getRuntime);
    return runtime != null && runtime.frame != null ? runtime.frame : null;
}

function resolveMessageDiagnostics(getRuntime = null, message = null) {
    let bus = resolveRuntimeBus(getRuntime);
    if (bus != null && typeof bus.getMessageDiagnostics === "function") {
        return bus.getMessageDiagnostics(message);
    }

    return createBusMessageDiagnostics({
        route: resolveRouteDiagnostics(getRuntime, message),
        causalityPolicy: resolveCausalityPolicyMessageDiagnostics(getRuntime, message)
    });
}

function isCausalityPolicyEnabled(policy = null) {
    return policy != null && policy.enabled !== false && policy.mode !== "off";
}

function resolveDiagnosticSummaryNumber(summary = null, key) {
    let value = summary != null && typeof summary === "object" ? summary[key] : null;
    return Number.isFinite(value) ? value : 0;
}

function resolveDiagnosticArrayCount(value = null) {
    return Array.isArray(value) ? value.length : 0;
}

function resolveReplayPolicyOptions(options = {}) {
    return options != null && typeof options === "object"
        && options.replayPolicy != null && typeof options.replayPolicy === "object"
        ? options.replayPolicy
        : {};
}

function createReplayPolicyHealthSummary(diagnostics = null) {
    let remap = diagnostics != null && diagnostics.remap != null ? diagnostics.remap : {};
    let causality = diagnostics != null && diagnostics.causalityPolicy != null
        ? diagnostics.causalityPolicy
        : {};
    let causalitySources = causality.sources != null ? causality.sources : {};
    let causalityPolicy = causality.policy != null && typeof causality.policy === "object"
        ? causality.policy
        : {};
    let blockGraphWarnings = causalityPolicy.blockGraphWarnings;

    return {
        policyPackCount: resolveDiagnosticArrayCount(diagnostics != null ? diagnostics.policyPackIds : null),
        allowlistCount: resolveDiagnosticArrayCount(diagnostics != null ? diagnostics.allowlist : null),
        remapActive: remap.active === true,
        remapRuleCount: resolveDiagnosticSummaryNumber(remap, "ruleCount"),
        remapContextIdCount: resolveDiagnosticSummaryNumber(remap, "contextIdCount"),
        remapInstanceIdCount: resolveDiagnosticSummaryNumber(remap, "instanceIdCount"),
        causalityPolicyRuntime: causalitySources.runtime === true,
        causalityPolicyPolicyPack: causalitySources.policyPack === true,
        causalityPolicyExplicit: causalitySources.explicit === true,
        causalityBlockGraphWarningsAll: blockGraphWarnings === true,
        causalityBlockGraphWarningCount: Array.isArray(blockGraphWarnings) ? blockGraphWarnings.length : 0
    };
}

function createHealthCheckError(error) {
    return {
        name: error != null && typeof error.name === "string" ? error.name : null,
        message: error != null && typeof error.message === "string" ? error.message : String(error),
        stack: error != null && typeof error.stack === "string" ? error.stack : null
    };
}

function countDiagnosticErrors(errors = []) {
    return errors.filter((error) => error != null).length;
}

function createRuntimeHealthIssue({
    source,
    check,
    code,
    severity = "error",
    message,
    details = null,
    raw = null,
    error = null
} = {}) {
    let issue = {
        source: typeof source === "string" && source.length > 0 ? source : "runtime",
        check: typeof check === "string" && check.length > 0 ? check : null,
        code: typeof code === "string" && code.length > 0 ? code : "runtime-health-issue",
        severity: typeof severity === "string" && severity.length > 0 ? severity : "error",
        message: typeof message === "string" && message.length > 0 ? message : null
    };

    if (details != null) {
        issue.details = details;
    }
    if (raw != null) {
        issue.raw = raw;
    }
    if (error != null) {
        issue.error = error;
    }

    return issue;
}

function appendDiagnosticCollectorIssue(issues, check, error) {
    if (error == null) {
        return;
    }

    issues.push(createRuntimeHealthIssue({
        source: "runtime-health",
        check: check,
        code: "diagnostic-collector-error",
        severity: "error",
        message: error.message,
        error: error
    }));
}

function appendAssemblyIssues(issues, assembly = null) {
    let assemblyIssues = assembly != null && Array.isArray(assembly.issues)
        ? assembly.issues
        : [];

    for (let i = 0; i < assemblyIssues.length; i++) {
        let issue = assemblyIssues[i] != null && typeof assemblyIssues[i] === "object"
            ? assemblyIssues[i]
            : {};
        issues.push(createRuntimeHealthIssue({
            source: "assembly",
            check: "assembly",
            code: issue.code,
            severity: issue.severity,
            message: issue.message || issue.code,
            details: issue.details || null,
            raw: assemblyIssues[i]
        }));
    }
}

function appendLayoutIssues(issues, layout = null) {
    let layoutIssues = layout != null && Array.isArray(layout.issues)
        ? layout.issues
        : [];

    for (let i = 0; i < layoutIssues.length; i++) {
        let issue = layoutIssues[i] != null && typeof layoutIssues[i] === "object"
            ? layoutIssues[i]
            : {};
        issues.push(createRuntimeHealthIssue({
            source: "layout",
            check: "layout",
            code: issue.code,
            severity: issue.severity,
            message: issue.message || issue.code,
            details: issue.details || null,
            raw: layoutIssues[i]
        }));
    }
}

function appendThemeIssues(issues, theme = null) {
    let themeIssues = theme != null && Array.isArray(theme.issues)
        ? theme.issues
        : [];

    for (let i = 0; i < themeIssues.length; i++) {
        let issue = themeIssues[i] != null && typeof themeIssues[i] === "object"
            ? themeIssues[i]
            : {};
        issues.push(createRuntimeHealthIssue({
            source: "theme",
            check: "theme",
            code: issue.code,
            severity: issue.severity,
            message: issue.message || issue.code,
            details: issue.details || null,
            raw: themeIssues[i]
        }));
    }
}

function appendDeferredIssues(issues, deferred = null) {
    let activationIssues = deferred != null && Array.isArray(deferred.activationIssues)
        ? deferred.activationIssues
        : [];
    let requirementIssues = deferred != null && Array.isArray(deferred.requirementIssues)
        ? deferred.requirementIssues
        : [];

    for (let i = 0; i < activationIssues.length; i++) {
        let issue = activationIssues[i] != null && typeof activationIssues[i] === "object"
            ? activationIssues[i]
            : {};
        issues.push(createRuntimeHealthIssue({
            source: "deferred",
            check: "deferred",
            code: "deferred-activation-issue",
            severity: "error",
            message: "Deferred plugin has activation issues",
            details: {
                pluginId: issue.pluginId || null,
                instanceId: issue.instanceId || null
            },
            raw: activationIssues[i]
        }));
    }

    for (let i = 0; i < requirementIssues.length; i++) {
        let issue = requirementIssues[i] != null && typeof requirementIssues[i] === "object"
            ? requirementIssues[i]
            : {};
        issues.push(createRuntimeHealthIssue({
            source: "deferred",
            check: "deferred",
            code: "deferred-requirement-issue",
            severity: "error",
            message: "Deferred plugin has requirement issues",
            details: {
                pluginId: issue.pluginId || null,
                instanceId: issue.instanceId || null
            },
            raw: requirementIssues[i]
        }));
    }
}

function appendRoutingIssues(issues, routing = null) {
    let routingIssues = routing != null && Array.isArray(routing.issues)
        ? routing.issues
        : [];

    for (let i = 0; i < routingIssues.length; i++) {
        let issue = routingIssues[i] != null && typeof routingIssues[i] === "object"
            ? routingIssues[i]
            : {};
        issues.push(createRuntimeHealthIssue({
            source: "routing",
            check: "routing",
            code: issue.code,
            severity: issue.severity,
            message: issue.message || issue.code,
            details: issue.details || null,
            raw: routingIssues[i]
        }));
    }
}

function appendDispatchIssues(issues, dispatchErrors = []) {
    for (let i = 0; i < dispatchErrors.length; i++) {
        let entry = dispatchErrors[i] != null && typeof dispatchErrors[i] === "object"
            ? dispatchErrors[i]
            : {};
        issues.push(createRuntimeHealthIssue({
            source: "dispatch",
            check: "dispatch",
            code: "dispatch-error",
            severity: "error",
            message: entry.errorMessage || "Bus dispatch error",
            details: {
                index: i,
                phase: entry.phase || null
            },
            raw: dispatchErrors[i]
        }));
    }
}

function collectRuntimeHealthIssues({
    assembly = null,
    assemblyError = null,
    layout = null,
    layoutError = null,
    theme = null,
    themeError = null,
    deferred = null,
    deferredError = null,
    routing = null,
    routeTableError = null,
    dispatchErrors = [],
    dispatchError = null,
    causalityPolicyError = null,
    replayPolicyError = null
} = {}) {
    let issues = [];

    appendAssemblyIssues(issues, assembly);
    appendLayoutIssues(issues, layout);
    appendThemeIssues(issues, theme);
    appendDeferredIssues(issues, deferred);
    appendRoutingIssues(issues, routing);
    appendDispatchIssues(issues, dispatchErrors);
    appendDiagnosticCollectorIssue(issues, "assembly", assemblyError);
    appendDiagnosticCollectorIssue(issues, "layout", layoutError);
    appendDiagnosticCollectorIssue(issues, "theme", themeError);
    appendDiagnosticCollectorIssue(issues, "deferred", deferredError);
    appendDiagnosticCollectorIssue(issues, "routing", routeTableError);
    appendDiagnosticCollectorIssue(issues, "dispatch", dispatchError);
    appendDiagnosticCollectorIssue(issues, "causalityPolicy", causalityPolicyError);
    appendDiagnosticCollectorIssue(issues, "replayPolicy", replayPolicyError);

    return issues;
}

export function createRuntimeDebugApi(getRuntime = null) {
    return {
        getRuntime() {
            return resolveRuntime(getRuntime);
        },
        getFrame() {
            return resolveRuntimeFrame(getRuntime);
        },
        getConfig() {
            return resolveRuntimeConfig(getRuntime);
        },
        getBus() {
            return resolveRuntimeBus(getRuntime);
        },
        getDispatchErrorLog() {
            return resolveDispatchErrorLog(getRuntime);
        },
        clearDispatchErrorLog() {
            let bus = resolveRuntimeBus(getRuntime);
            if (bus != null && typeof bus.clearDispatchErrorLog === "function") {
                bus.clearDispatchErrorLog();
            }
        },
        getRouteDiagnostics(message) {
            return resolveRouteDiagnostics(getRuntime, message);
        },
        getRouteTableDiagnostics() {
            return resolveRouteTableDiagnostics(getRuntime);
        },
        getComponentTree() {
            return createRuntimeComponentTreeDiagnostics(getRuntime);
        },
        getComponentTreeRows() {
            return createRuntimeComponentTreeRows(getRuntime);
        },
        getDndTemplateDiagnostics() {
            return createRuntimeDndTemplateDiagnostics(getRuntime);
        },
        getDndTemplateDiagnosticsRows() {
            return createRuntimeDndTemplateRows(getRuntime);
        },
        getRoomMap() {
            return createRuntimeRoomMapDiagnostics(getRuntime);
        },
        getRoomMapRows() {
            return createRuntimeRoomMapRows(getRuntime);
        },
        getCausalityPolicyDiagnostics() {
            return resolveCausalityPolicyDiagnostics(getRuntime);
        },
        getCausalityPolicyMessageDiagnostics(message) {
            return resolveCausalityPolicyMessageDiagnostics(getRuntime, message);
        },
        getMessageDiagnostics(message) {
            return resolveMessageDiagnostics(getRuntime, message);
        },
        getHealth(options = {}) {
            let assembly = null;
            let assemblyError = null;
            try {
                assembly = resolvePluginAssemblyDiagnostics(getRuntime);
            } catch (error) {
                assemblyError = createHealthCheckError(error);
            }

            let layout = null;
            let layoutError = null;
            try {
                layout = resolveRuntimeLayoutDiagnostics(getRuntime);
            } catch (error) {
                layoutError = createHealthCheckError(error);
            }

            let theme = null;
            let themeError = null;
            try {
                theme = resolveRuntimeThemeDiagnostics(getRuntime);
            } catch (error) {
                themeError = createHealthCheckError(error);
            }

            let deferred = null;
            let deferredError = null;
            try {
                deferred = resolveDeferredHealth(getRuntime, options);
            } catch (error) {
                deferredError = createHealthCheckError(error);
            }

            let routeTable = null;
            let routeTableError = null;
            try {
                routeTable = resolveRouteTableDiagnostics(getRuntime);
            } catch (error) {
                routeTableError = createHealthCheckError(error);
            }
            let routingDiagnostics = routeTableError == null
                ? createRoutingHealthDiagnostics(routeTable)
                : createRoutingHealthDiagnostics(null);

            let dispatchErrors = [];
            let dispatchError = null;
            try {
                dispatchErrors = resolveDispatchErrorLog(getRuntime);
                if (!Array.isArray(dispatchErrors)) {
                    dispatchErrors = [];
                }
            } catch (error) {
                dispatchError = createHealthCheckError(error);
            }

            let causalityPolicy = null;
            let causalityPolicyError = null;
            try {
                causalityPolicy = resolveCausalityPolicy(getRuntime);
            } catch (error) {
                causalityPolicyError = createHealthCheckError(error);
            }

            let causalityPolicyDiagnostics = null;
            if (causalityPolicyError == null) {
                try {
                    causalityPolicyDiagnostics = resolveCausalityPolicyDiagnostics(getRuntime);
                } catch (error) {
                    causalityPolicyError = createHealthCheckError(error);
                }
            }
            let causalityPolicySummary = causalityPolicyDiagnostics != null
                && causalityPolicyDiagnostics.summary != null
                ? causalityPolicyDiagnostics.summary
                : null;
            let replayPolicy = null;
            let replayPolicyError = null;
            try {
                replayPolicy = resolveReplayPolicyDiagnostics(getRuntime, resolveReplayPolicyOptions(options));
            } catch (error) {
                replayPolicyError = createHealthCheckError(error);
            }
            let replayPolicySummary = createReplayPolicyHealthSummary(replayPolicy);
            let assemblyHealthy = assemblyError == null && (assembly == null || assembly.healthy !== false);
            let layoutHealthy = layoutError == null && (layout == null || layout.healthy !== false);
            let themeHealthy = themeError == null && (theme == null || theme.healthy !== false);
            let deferredHealthy = deferredError == null && (deferred == null || deferred.healthy !== false);
            let routingHealthy = routeTableError == null && routingDiagnostics.healthy === true;
            let dispatchHealthy = dispatchError == null && dispatchErrors.length === 0;
            let causalityPolicyHealthy = causalityPolicyError == null;
            let replayPolicyHealthy = replayPolicyError == null;
            let healthy = assemblyHealthy
                && layoutHealthy
                && themeHealthy
                && deferredHealthy
                && routingHealthy
                && dispatchHealthy
                && causalityPolicyHealthy
                && replayPolicyHealthy;
            let diagnosticErrors = countDiagnosticErrors([
                assemblyError,
                layoutError,
                themeError,
                deferredError,
                routeTableError,
                dispatchError,
                causalityPolicyError,
                replayPolicyError
            ]);
            let issues = collectRuntimeHealthIssues({
                assembly: assembly,
                assemblyError: assemblyError,
                layout: layout,
                layoutError: layoutError,
                theme: theme,
                themeError: themeError,
                deferred: deferred,
                deferredError: deferredError,
                routing: routingDiagnostics,
                routeTableError: routeTableError,
                dispatchErrors: dispatchErrors,
                dispatchError: dispatchError,
                causalityPolicyError: causalityPolicyError,
                replayPolicyError: replayPolicyError
            });

            return {
                healthy: healthy,
                status: healthy ? "healthy" : "degraded",
                summary: {
                    issues: issues.length,
                    assemblyIssues: assembly != null && assembly.summary != null
                        ? assembly.summary.issues || 0
                        : 0,
                    assemblyErrors: assembly != null && assembly.summary != null
                        ? assembly.summary.errors || 0
                        : 0,
                    assemblyWarnings: assembly != null && assembly.summary != null
                        ? assembly.summary.warnings || 0
                        : 0,
                    layoutIssues: layout != null && layout.summary != null
                        ? layout.summary.issues || 0
                        : 0,
                    layoutErrors: layout != null && layout.summary != null
                        ? layout.summary.errors || 0
                        : 0,
                    layoutWarnings: layout != null && layout.summary != null
                        ? layout.summary.warnings || 0
                        : 0,
                    themeTemplates: theme != null && theme.summary != null
                        ? theme.summary.templates || 0
                        : 0,
                    themeIssues: theme != null && theme.summary != null
                        ? theme.summary.issues || 0
                        : 0,
                    themeErrors: theme != null && theme.summary != null
                        ? theme.summary.errors || 0
                        : 0,
                    themeWarnings: theme != null && theme.summary != null
                        ? theme.summary.warnings || 0
                        : 0,
                    deferredActivationIssues: deferred != null && deferred.issues != null
                        ? deferred.issues.activation || 0
                        : 0,
                    deferredRequirementIssues: deferred != null && deferred.issues != null
                        ? deferred.issues.requirements || 0
                        : 0,
                    routeCount: resolveDiagnosticSummaryNumber(routeTable, "routeCount"),
                    routeRoomCount: resolveDiagnosticSummaryNumber(routeTable, "roomCount"),
                    ownerRouteCount: resolveDiagnosticSummaryNumber(routeTable, "ownerRouteCount"),
                    fanOutRouteCount: resolveDiagnosticSummaryNumber(routeTable, "fanOutRouteCount"),
                    unknownRouteCount: resolveDiagnosticSummaryNumber(routeTable, "unknownRouteCount"),
                    unscopedRouteCount: resolveDiagnosticSummaryNumber(routeTable, "unscopedRouteCount"),
                    subscriptionRouteCount: resolveDiagnosticSummaryNumber(routeTable, "subscriptionRouteCount"),
                    subscriptionSubscriberCount: resolveDiagnosticSummaryNumber(
                        routeTable,
                        "subscriptionSubscriberCount"
                    ),
                    unscopedSubscriptionRouteCount: resolveDiagnosticSummaryNumber(
                        routeTable,
                        "unscopedSubscriptionRouteCount"
                    ),
                    unscopedSubscriptionSubscriberCount: resolveDiagnosticSummaryNumber(
                        routeTable,
                        "unscopedSubscriptionSubscriberCount"
                    ),
                    globalSubscriptionRouteCount: resolveDiagnosticSummaryNumber(
                        routeTable,
                        "globalSubscriptionRouteCount"
                    ),
                    globalSubscriptionSubscriberCount: resolveDiagnosticSummaryNumber(
                        routeTable,
                        "globalSubscriptionSubscriberCount"
                    ),
                    routingIssues: routingDiagnostics.summary.issues,
                    routingErrors: routingDiagnostics.summary.errors,
                    routingWarnings: routingDiagnostics.summary.warnings,
                    dispatchErrors: dispatchErrors.length,
                    causalityPolicyEnabled: isCausalityPolicyEnabled(causalityPolicy),
                    causalityPolicyTrackedCorrelations: resolveDiagnosticSummaryNumber(
                        causalityPolicySummary,
                        "correlationCount"
                    ),
                    causalityPolicyTrackedSignatures: resolveDiagnosticSummaryNumber(
                        causalityPolicySummary,
                        "signatureCount"
                    ),
                    causalityPolicyRepeatedSignatures: resolveDiagnosticSummaryNumber(
                        causalityPolicySummary,
                        "repeatedSignatureCount"
                    ),
                    causalityPolicyAtLimit: resolveDiagnosticSummaryNumber(
                        causalityPolicySummary,
                        "atLimitCount"
                    ),
                    causalityPolicyOverLimit: resolveDiagnosticSummaryNumber(
                        causalityPolicySummary,
                        "overLimitCount"
                    ),
                    causalityPolicyMaxSignatureCount: resolveDiagnosticSummaryNumber(
                        causalityPolicySummary,
                        "maxSignatureCount"
                    ),
                    causalityPolicyTrackedMessages: resolveDiagnosticSummaryNumber(
                        causalityPolicySummary,
                        "trackedMessageCount"
                    ),
                    causalityPolicyGraphWarnings: resolveDiagnosticSummaryNumber(
                        causalityPolicySummary,
                        "causalityWarningCount"
                    ),
                    causalityPolicyCycles: resolveDiagnosticSummaryNumber(
                        causalityPolicySummary,
                        "causalityCycleCount"
                    ),
                    causalityPolicyOrphans: resolveDiagnosticSummaryNumber(
                        causalityPolicySummary,
                        "orphanCausationCount"
                    ),
                    causalityPolicyDuplicateMessageIds: resolveDiagnosticSummaryNumber(
                        causalityPolicySummary,
                        "duplicateMessageIdCount"
                    ),
                    causalityPolicySelfCausations: resolveDiagnosticSummaryNumber(
                        causalityPolicySummary,
                        "selfCausationCount"
                    ),
                    causalityPolicyMissingMessageIds: resolveDiagnosticSummaryNumber(
                        causalityPolicySummary,
                        "missingMessageIdCount"
                    ),
                    replayPolicyPackCount: replayPolicySummary.policyPackCount,
                    replayAllowlistCount: replayPolicySummary.allowlistCount,
                    replayRemapActive: replayPolicySummary.remapActive,
                    replayRemapRuleCount: replayPolicySummary.remapRuleCount,
                    replayRemapContextIdCount: replayPolicySummary.remapContextIdCount,
                    replayRemapInstanceIdCount: replayPolicySummary.remapInstanceIdCount,
                    replayCausalityPolicyRuntime: replayPolicySummary.causalityPolicyRuntime,
                    replayCausalityPolicyPolicyPack: replayPolicySummary.causalityPolicyPolicyPack,
                    replayCausalityPolicyExplicit: replayPolicySummary.causalityPolicyExplicit,
                    replayCausalityBlockGraphWarningsAll: replayPolicySummary.causalityBlockGraphWarningsAll,
                    replayCausalityBlockGraphWarningCount: replayPolicySummary.causalityBlockGraphWarningCount,
                    diagnosticErrors: diagnosticErrors
                },
                issues: issues,
                checks: {
                    assembly: {
                        healthy: assemblyHealthy,
                        diagnostics: assembly,
                        error: assemblyError
                    },
                    layout: {
                        healthy: layoutHealthy,
                        diagnostics: layout,
                        error: layoutError
                    },
                    theme: {
                        healthy: themeHealthy,
                        diagnostics: theme,
                        error: themeError
                    },
                    deferred: {
                        healthy: deferredHealthy,
                        health: deferred,
                        error: deferredError
                    },
                    routing: {
                        healthy: routingHealthy,
                        diagnostics: routeTable,
                        summary: routingDiagnostics.summary,
                        issues: routingDiagnostics.issues,
                        error: routeTableError
                    },
                    dispatch: {
                        healthy: dispatchHealthy,
                        errors: dispatchErrors.length,
                        entries: dispatchErrors,
                        error: dispatchError
                    },
                    causalityPolicy: {
                        healthy: causalityPolicyHealthy,
                        enabled: isCausalityPolicyEnabled(causalityPolicy),
                        policy: causalityPolicy,
                        diagnostics: causalityPolicyDiagnostics,
                        error: causalityPolicyError
                    },
                    replayPolicy: {
                        healthy: replayPolicyHealthy,
                        diagnostics: replayPolicy,
                        summary: replayPolicySummary,
                        error: replayPolicyError
                    }
                }
            };
        },
        getSender() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getSender === "function"
                ? bus.getSender()
                : null;
        },
        getPluginDefinitionRegistry() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getPluginDefinitionRegistry === "function"
                ? bus.getPluginDefinitionRegistry()
                : null;
        },
        getPluginAssemblyRegistry() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getPluginAssemblyRegistry === "function"
                ? bus.getPluginAssemblyRegistry()
                : null;
        },
        getPluginInstanceRegistry() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getPluginInstanceRegistry === "function"
                ? bus.getPluginInstanceRegistry()
                : null;
        },
        getPluginInstanceResolver() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getPluginInstanceResolver === "function"
                ? bus.getPluginInstanceResolver()
                : null;
        },
        getCapabilityResolver() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getCapabilityResolver === "function"
                ? bus.getCapabilityResolver()
                : null;
        },
        getPluginReferenceResolver() {
            return resolvePluginReferenceResolver(getRuntime);
        },
        getPluginDefinition(ref) {
            let registry = this.getPluginDefinitionRegistry();
            if (hasMultiplePluginDefinitions(this, ref)) {
                return null;
            }

            return registry != null && typeof registry.getDefinition === "function"
                ? registry.getDefinition(ref)
                : null;
        },
        getPluginAssembly(ref) {
            let registry = this.getPluginAssemblyRegistry();
            if (hasMultiplePluginAssemblyEntries(this, ref)) {
                return null;
            }

            return registry != null && typeof registry.getEntry === "function"
                ? registry.getEntry(ref)
                : null;
        },
        getPluginAssemblyDiagnostics() {
            return resolvePluginAssemblyDiagnostics(getRuntime);
        },
        getLayoutDiagnostics() {
            return resolveRuntimeLayoutDiagnostics(getRuntime);
        },
        getThemeDiagnostics() {
            return resolveRuntimeThemeDiagnostics(getRuntime);
        },
        getReplayPolicyDiagnostics(options = {}) {
            return resolveReplayPolicyDiagnostics(getRuntime, options);
        },
        describePluginReference(ref) {
            let resolver = this.getPluginReferenceResolver();
            if (isAmbiguousPluginReference(this, ref)) {
                return null;
            }

            return resolver != null && typeof resolver.describe === "function"
                ? resolver.describe(ref)
                : null;
        },
        sendMessage(message) {
            let sender = requireRuntimeBus(getRuntime).getSender();
            if (sender == null || typeof sender.sendMessage !== "function") {
                throw new Error("Runtime debug API requires an active sender");
            }
            sender.sendMessage(message);
        }
    };
}

export function syncRuntimeDebugApi(target = globalThis, getRuntime = null) {
    if (typeof target === "undefined" || target == null) {
        return null;
    }

    let root = target.__YM_BOOTSTRAP_DEBUG__;
    if (root == null || typeof root !== "object") {
        return null;
    }

    let runtime = resolveRuntime(getRuntime);
    if (runtime == null) {
        delete root.runtime;
        return null;
    }

    let api = createRuntimeDebugApi(getRuntime);
    root.runtime = api;
    return api;
}
