import {
    WORKSPACE_CLOSE_ACTIVE_CONTEXT,
    WORKSPACE_CLOSE_CONTEXT,
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW
} from "../components/WorkspaceIntentNames";
import {
    createPlanAliasState,
    openContextInAliasState,
    removeContextFromAliasState,
    resolveContextReference,
    resolvePlanContextId,
    selectContextInAliasState
} from "./PlanAliases";
import PlanValidator from "./PlanValidator";

function getPlanSteps(plan) {
    if (Array.isArray(plan)) {
        return plan;
    }
    if (plan != null && typeof plan === 'object' && Array.isArray(plan.steps)) {
        return plan.steps;
    }
    return [];
}

export default class PlanExecutor {

    constructor({tabbedPane = null, resolver = null, validator = null} = {}) {
        this.tabbedPane = tabbedPane;
        this.resolver = resolver || null;
        this.validator = validator || new PlanValidator({resolver: resolver || null});
    }

    setTabbedPane(tabbedPane) {
        this.tabbedPane = tabbedPane;
        if (this.resolver != null && typeof this.resolver.setTabbedPane === 'function') {
            this.resolver.setTabbedPane(tabbedPane);
        }
    }

    getTabbedPane() {
        return this.tabbedPane;
    }

    setResolver(resolver) {
        this.resolver = resolver;
        if (this.validator != null && typeof this.validator.setResolver === 'function') {
            this.validator.setResolver(resolver);
        }
    }

    getResolver() {
        return this.resolver;
    }

    setValidator(validator) {
        this.validator = validator;
    }

    getValidator() {
        return this.validator;
    }

    execute(plan, {contextId = null, allow = null, validate = true} = {}) {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null) {
            return {
                ok: false,
                errors: [{index: -1, code: 'TABBED_PANE_REQUIRED', message: 'PlanExecutor requires a TabbedPane'}],
                executed: []
            };
        }

        let validator = this.getValidator();
        let validation = validate && validator != null && typeof validator.validatePlan === 'function'
            ? validator.validatePlan(plan, {contextId: contextId, allow: allow})
            : {ok: true, errors: []};
        if (!validation.ok) {
            return {
                ok: false,
                errors: validation.errors,
                executed: []
            };
        }

        let resolver = this.getResolver();
        let planningContext = resolver != null && typeof resolver.resolvePlanningContext === 'function'
            ? resolver.resolvePlanningContext({contextId: contextId})
            : null;
        let aliasState = createPlanAliasState({
            activeContextId: planningContext != null && planningContext.scope != null && planningContext.scope.workspace != null
                ? planningContext.scope.workspace.activeContextId
                : null,
            openContextIds: planningContext != null && planningContext.scope != null && planningContext.scope.workspace != null
                ? planningContext.scope.workspace.openContextIds
                : []
        });
        let steps = getPlanSteps(plan);
        let executed = [];

        for (let i = 0; i < steps.length; i++) {
            let step = steps[i];
            let result = this.executeStep(step, {
                index: i,
                aliasState: aliasState
            });
            executed.push(result);
            if (!result.ok) {
                return {
                    ok: false,
                    errors: result.errors || [],
                    executed: executed
                };
            }
        }

        return {
            ok: true,
            errors: [],
            executed: executed
        };
    }

    executeStep(step, {index, aliasState}) {
        let tabbedPane = this.getTabbedPane();
        let meta = step != null && step.meta != null && typeof step.meta === 'object' ? step.meta : {};
        let name = step != null ? step.name : null;

        if (name === WORKSPACE_OPEN_CONTEXT) {
            let contextId = tabbedPane.openWorkspaceContext(meta);
            let contextAlias = openContextInAliasState(aliasState, contextId, meta.contextAlias);
            return {
                index: index,
                name: name,
                ok: true,
                resolvedContextId: contextId,
                contextAlias: contextAlias
            };
        }

        if (name === WORKSPACE_CLOSE_ACTIVE_CONTEXT) {
            let activeContextId = tabbedPane.getSelectedTabContextId();
            let closed = tabbedPane.closeActiveWorkspaceContext();
            if (closed === false || closed == null) {
                return {
                    index: index,
                    name: name,
                    ok: false,
                    errors: [{index: index, code: 'EXECUTION_FAILED', message: 'Failed to close active workspace context'}]
                };
            }
            removeContextFromAliasState(aliasState, activeContextId);
            aliasState.activeContextId = tabbedPane.getSelectedTabContextId();
            return {
                index: index,
                name: name,
                ok: true,
                resolvedContextId: activeContextId
            };
        }

        let reference = resolveContextReference(meta);
        let resolvedContextId = resolvePlanContextId(aliasState, reference);

        if (name === WORKSPACE_SELECT_CONTEXT) {
            let selected = tabbedPane.selectWorkspaceContext(resolvedContextId);
            if (!selected) {
                return {
                    index: index,
                    name: name,
                    ok: false,
                    errors: [{index: index, code: 'EXECUTION_FAILED', message: 'Failed to select workspace context "' + reference + '"'}]
                };
            }
            selectContextInAliasState(aliasState, resolvedContextId);
            return {
                index: index,
                name: name,
                ok: true,
                resolvedContextId: resolvedContextId
            };
        }

        if (name === WORKSPACE_CLOSE_CONTEXT) {
            let closed = tabbedPane.closeWorkspaceContext(resolvedContextId);
            if (!closed) {
                return {
                    index: index,
                    name: name,
                    ok: false,
                    errors: [{index: index, code: 'EXECUTION_FAILED', message: 'Failed to close workspace context "' + reference + '"'}]
                };
            }
            removeContextFromAliasState(aliasState, resolvedContextId);
            aliasState.activeContextId = tabbedPane.getSelectedTabContextId();
            return {
                index: index,
                name: name,
                ok: true,
                resolvedContextId: resolvedContextId
            };
        }

        if (name === WORKSPACE_SET_ACTIVE_VIEW) {
            let changed = tabbedPane.setActiveWorkspaceView(resolvedContextId, meta.viewId);
            if (!changed) {
                return {
                    index: index,
                    name: name,
                    ok: false,
                    errors: [{index: index, code: 'EXECUTION_FAILED', message: 'Failed to switch workspace view "' + meta.viewId + '"'}]
                };
            }
            return {
                index: index,
                name: name,
                ok: true,
                resolvedContextId: resolvedContextId,
                resolvedViewId: meta.viewId
            };
        }

        return {
            index: index,
            name: name,
            ok: false,
            errors: [{index: index, code: 'UNSUPPORTED_INTENT', message: 'Unsupported planning intent "' + name + '"'}]
        };
    }
}
