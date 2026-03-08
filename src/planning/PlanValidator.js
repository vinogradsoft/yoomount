import {
    WORKSPACE_CLOSE_ACTIVE_CONTEXT,
    WORKSPACE_CLOSE_CONTEXT,
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW
} from "./WorkspacePlanningIntentNames";
import {
    ACTIVE_CONTEXT_ALIAS,
    createPlanAliasState,
    createSyntheticContextId,
    isPlanningAlias,
    openContextInAliasState,
    removeContextFromAliasState,
    resolveContextReference,
    resolvePlanContextId,
    selectContextInAliasState
} from "./PlanAliases";
import {DEFAULT_PLANNING_INTENTS} from "./PlanRequestBuilder";
import ExecutionContextResolver from "./ExecutionContextResolver";

function normalizeNullableString(value) {
    return typeof value === 'string' && value.length > 0 ? value : null;
}

function getPlanSteps(plan) {
    if (Array.isArray(plan)) {
        return plan;
    }
    if (plan != null && typeof plan === 'object' && Array.isArray(plan.steps)) {
        return plan.steps;
    }
    return [];
}

function createError(index, code, message) {
    return {
        index: index,
        code: code,
        message: message
    };
}

function getAllowlist(allow) {
    if (Array.isArray(allow) && allow.length > 0) {
        return new Set(allow);
    }
    return new Set(DEFAULT_PLANNING_INTENTS);
}

export default class PlanValidator {

    constructor({resolver = null} = {}) {
        this.resolver = resolver || new ExecutionContextResolver();
    }

    setResolver(resolver) {
        this.resolver = resolver;
    }

    getResolver() {
        return this.resolver;
    }

    validatePlan(plan, {contextId = null, allow = null} = {}) {
        let steps = getPlanSteps(plan);
        let allowlist = getAllowlist(allow);
        let resolver = this.getResolver();
        let planningContext = resolver != null && typeof resolver.resolvePlanningContext === 'function'
            ? resolver.resolvePlanningContext({contextId: contextId})
            : null;
        let resolvedViews = resolver != null && typeof resolver.resolveRegisteredViews === 'function'
            ? resolver.resolveRegisteredViews({contextId: contextId})
            : [];
        let registeredViews = Array.isArray(resolvedViews)
            ? resolvedViews.map(function (view) {
                return view.viewId;
            })
            : [];
        let aliasState = createPlanAliasState({
            activeContextId: planningContext != null && planningContext.scope != null && planningContext.scope.workspace != null
                ? planningContext.scope.workspace.activeContextId
                : null,
            openContextIds: planningContext != null && planningContext.scope != null && planningContext.scope.workspace != null
                ? planningContext.scope.workspace.openContextIds
                : []
        });
        let errors = [];

        for (let i = 0; i < steps.length; i++) {
            let step = steps[i];
            let result = this.validateStep(step, {
                index: i,
                allowlist: allowlist,
                aliasState: aliasState,
                registeredViews: registeredViews
            });
            if (!result.ok) {
                errors = errors.concat(result.errors);
            }
        }

        return {
            ok: errors.length === 0,
            errors: errors
        };
    }

    validateStep(step, {index, allowlist, aliasState, registeredViews}) {
        if (step == null || typeof step !== 'object') {
            return {
                ok: false,
                errors: [createError(index, 'INVALID_STEP', 'Plan step must be an object')]
            };
        }

        if (step.type !== 'intent') {
            return {
                ok: false,
                errors: [createError(index, 'UNSUPPORTED_STEP_TYPE', 'Plan step type must be "intent"')]
            };
        }

        let name = normalizeNullableString(step.name);
        if (name == null) {
            return {
                ok: false,
                errors: [createError(index, 'MISSING_INTENT_NAME', 'Plan step intent name is required')]
            };
        }

        if (!allowlist.has(name)) {
            return {
                ok: false,
                errors: [createError(index, 'INTENT_NOT_ALLOWED', 'Intent "' + name + '" is not allowed for planning')]
            };
        }

        let meta = step.meta != null && typeof step.meta === 'object' ? step.meta : {};
        let errors = [];

        if (name === WORKSPACE_OPEN_CONTEXT) {
            let syntheticContextId = createSyntheticContextId(aliasState);
            openContextInAliasState(aliasState, syntheticContextId, normalizeNullableString(meta.contextAlias));
            return {
                ok: true,
                errors: []
            };
        }

        if (name === WORKSPACE_CLOSE_ACTIVE_CONTEXT) {
            if (aliasState.activeContextId == null) {
                errors.push(createError(index, 'ACTIVE_CONTEXT_REQUIRED', 'Active workspace context is required for WORKSPACE_CLOSE_ACTIVE_CONTEXT'));
            } else {
                removeContextFromAliasState(aliasState, aliasState.activeContextId);
            }

            return {
                ok: errors.length === 0,
                errors: errors
            };
        }

        let reference = resolveContextReference(meta);
        if (reference == null) {
            errors.push(createError(index, 'MISSING_CONTEXT_REFERENCE', 'Plan step requires contextRef, contextAlias, or contextId'));
            return {
                ok: false,
                errors: errors
            };
        }

        let resolvedContextId = resolvePlanContextId(aliasState, reference);
        if (resolvedContextId == null) {
            let label = isPlanningAlias(reference) ? 'alias' : 'context';
            errors.push(createError(index, 'UNKNOWN_CONTEXT_REFERENCE', 'Unknown ' + label + ' reference "' + reference + '"'));
            return {
                ok: false,
                errors: errors
            };
        }

        if (name === WORKSPACE_SELECT_CONTEXT) {
            if (!selectContextInAliasState(aliasState, resolvedContextId)) {
                errors.push(createError(index, 'SELECT_TARGET_NOT_OPEN', 'Context "' + reference + '" is not available for selection'));
            }
            return {
                ok: errors.length === 0,
                errors: errors
            };
        }

        if (name === WORKSPACE_CLOSE_CONTEXT) {
            removeContextFromAliasState(aliasState, resolvedContextId);
            return {
                ok: true,
                errors: []
            };
        }

        if (name === WORKSPACE_SET_ACTIVE_VIEW) {
            let viewId = normalizeNullableString(meta.viewId);
            if (viewId == null) {
                errors.push(createError(index, 'MISSING_VIEW_ID', 'WORKSPACE_SET_ACTIVE_VIEW requires viewId'));
            } else if (registeredViews.length > 0 && registeredViews.indexOf(viewId) === -1) {
                errors.push(createError(index, 'UNKNOWN_VIEW', 'View "' + viewId + '" is not registered'));
            }
            return {
                ok: errors.length === 0,
                errors: errors
            };
        }

        if (reference === ACTIVE_CONTEXT_ALIAS && aliasState.activeContextId == null) {
            errors.push(createError(index, 'ACTIVE_CONTEXT_REQUIRED', 'Active workspace context is required'));
        }

        return {
            ok: errors.length === 0,
            errors: errors
        };
    }
}
