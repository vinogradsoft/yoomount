import {
    WORKSPACE_CLOSE_ACTIVE_CONTEXT,
    WORKSPACE_CLOSE_CONTEXT,
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW
} from "./WorkspacePlanningIntentNames";
import {
    TABBED_PANE_CLOSE_TAB,
    TABBED_PANE_SELECT_TAB,
    TABBED_PANE_UPDATE_TAB
} from "../components/TabbedPaneIntentNames";
import {
    createPlanAliasState,
    openContextInAliasState,
    removeContextFromAliasState,
    resolveContextReference,
    resolvePlanContextId,
    selectContextInAliasState
} from "./PlanAliases";
import PlanValidator from "./PlanValidator";
import Tab from "../components/Tab";

function getPlanSteps(plan) {
    if (Array.isArray(plan)) {
        return plan;
    }
    if (plan != null && typeof plan === 'object' && Array.isArray(plan.steps)) {
        return plan.steps;
    }
    return [];
}

function normalizeNullableString(value) {
    return typeof value === 'string' && value.length > 0 ? value : null;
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

function getActiveContextId(tabbedPane) {
    if (tabbedPane != null && typeof tabbedPane.getActiveContextId === 'function') {
        return normalizeNullableString(tabbedPane.getActiveContextId());
    }
    return null;
}

function resolveContextIdFromMeta(meta) {
    if (meta == null || typeof meta !== 'object') {
        return null;
    }
    return normalizeNullableString(meta.contextId)
        || normalizeNullableString(meta.id)
        || normalizeNullableString(meta.tabId);
}

function resolveTitle(meta) {
    if (meta == null || typeof meta !== 'object') {
        return null;
    }
    return normalizeNullableString(meta.title) || normalizeNullableString(meta.label);
}

function resolveHostedComponent(meta) {
    if (meta == null || typeof meta !== 'object') {
        return null;
    }

    let component = meta.component != null ? meta.component : meta.hostedComponent;
    if (component == null || typeof component !== 'object') {
        return null;
    }

    if (typeof component.getParent === 'function' && typeof component.getId === 'function') {
        return component;
    }

    return null;
}

function createContextData(meta) {
    let source = meta != null && typeof meta === 'object' ? meta : {};
    let result = {};

    if (Object.prototype.hasOwnProperty.call(source, 'resourceRef')) {
        result.resourceRef = source.resourceRef;
    }
    if (Object.prototype.hasOwnProperty.call(source, 'projectData')) {
        result.projectData = cloneValue(source.projectData);
    }
    if (Object.prototype.hasOwnProperty.call(source, 'stateRef')) {
        result.stateRef = source.stateRef;
    }
    if (Object.prototype.hasOwnProperty.call(source, 'documentSessionId')) {
        result.documentSessionId = source.documentSessionId;
    }
    if (Object.prototype.hasOwnProperty.call(source, 'documentType')) {
        result.documentType = source.documentType;
    }

    let activeViewId = normalizeNullableString(source.activeViewId) || normalizeNullableString(source.viewId);
    if (activeViewId != null) {
        result.activeViewId = activeViewId;
    }

    return result;
}

function createTabOptions(meta) {
    let source = meta != null && typeof meta === 'object' ? meta : {};
    let options = {};
    let title = resolveTitle(source);

    if (title != null) {
        options.title = title;
    }
    if (Object.prototype.hasOwnProperty.call(source, 'icon')) {
        options.icon = source.icon;
    }
    if (Object.prototype.hasOwnProperty.call(source, 'tooltip')) {
        options.tooltip = source.tooltip;
    }
    if (Object.prototype.hasOwnProperty.call(source, 'closable')) {
        options.closable = source.closable !== false;
    }
    if (Object.prototype.hasOwnProperty.call(source, 'dirty')) {
        options.dirty = source.dirty === true;
    }
    if (Object.prototype.hasOwnProperty.call(source, 'enabled')) {
        options.enabled = source.enabled !== false;
    } else if (Object.prototype.hasOwnProperty.call(source, 'disabled')) {
        options.enabled = source.disabled !== true;
    }
    if (Object.prototype.hasOwnProperty.call(source, 'dndSourceSpec')) {
        options.dndSourceSpec = source.dndSourceSpec;
    }
    if (Object.prototype.hasOwnProperty.call(source, 'dndTargetSpec')) {
        options.dndTargetSpec = source.dndTargetSpec;
    }

    options.select = source.activate !== false;
    options.contextData = createContextData(source);
    return options;
}

function syncHostedComponentActiveView(tabbedPane, contextId, viewId) {
    if (tabbedPane == null || typeof tabbedPane.getContentComponent !== 'function') {
        return;
    }

    let hosted = tabbedPane.getContentComponent(contextId);
    if (hosted == null || typeof hosted !== 'object') {
        return;
    }

    if (typeof hosted.setActiveViewId === 'function') {
        hosted.setActiveViewId(viewId);
        return;
    }

    if (typeof hosted.setViewId === 'function') {
        hosted.setViewId(viewId);
        return;
    }

    if (typeof hosted.updateContext === 'function') {
        hosted.updateContext({activeViewId: viewId});
        return;
    }

    hosted.activeViewId = viewId;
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
            let tab = new Tab();
            let contextId = resolveContextIdFromMeta(meta);
            if (contextId != null) {
                tab.setId(contextId);
            }

            let hostedComponent = resolveHostedComponent(meta);
            let openOptions = createTabOptions(meta);
            let created = tabbedPane.openTab({
                tab: tab,
                content: hostedComponent,
                select: openOptions.select !== false,
                options: openOptions
            });
            let openedContextId = created != null ? normalizeNullableString(created.tabId) : null;
            if (openedContextId == null) {
                return {
                    index: index,
                    name: name,
                    ok: false,
                    errors: [{index: index, code: 'EXECUTION_FAILED', message: 'Failed to open workspace context'}]
                };
            }

            let contextAlias = openContextInAliasState(aliasState, openedContextId, normalizeNullableString(meta.contextAlias));
            return {
                index: index,
                name: name,
                ok: true,
                resolvedContextId: openedContextId,
                contextAlias: contextAlias
            };
        }

        if (name === WORKSPACE_CLOSE_ACTIVE_CONTEXT) {
            let activeContextId = getActiveContextId(tabbedPane);
            if (activeContextId == null || typeof tabbedPane.applyIntent !== 'function') {
                return {
                    index: index,
                    name: name,
                    ok: false,
                    errors: [{index: index, code: 'EXECUTION_FAILED', message: 'Failed to close active workspace context'}]
                };
            }

            let closed = tabbedPane.applyIntent(TABBED_PANE_CLOSE_TAB, {tabId: activeContextId});
            if (!closed) {
                return {
                    index: index,
                    name: name,
                    ok: false,
                    errors: [{index: index, code: 'EXECUTION_FAILED', message: 'Failed to close active workspace context'}]
                };
            }

            removeContextFromAliasState(aliasState, activeContextId);
            aliasState.activeContextId = getActiveContextId(tabbedPane);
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
            let selected = resolvedContextId != null && typeof tabbedPane.applyIntent === 'function'
                ? tabbedPane.applyIntent(TABBED_PANE_SELECT_TAB, {tabId: resolvedContextId})
                : false;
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
            let closed = resolvedContextId != null && typeof tabbedPane.applyIntent === 'function'
                ? tabbedPane.applyIntent(TABBED_PANE_CLOSE_TAB, {tabId: resolvedContextId})
                : false;
            if (!closed) {
                return {
                    index: index,
                    name: name,
                    ok: false,
                    errors: [{index: index, code: 'EXECUTION_FAILED', message: 'Failed to close workspace context "' + reference + '"'}]
                };
            }
            removeContextFromAliasState(aliasState, resolvedContextId);
            aliasState.activeContextId = getActiveContextId(tabbedPane);
            return {
                index: index,
                name: name,
                ok: true,
                resolvedContextId: resolvedContextId
            };
        }

        if (name === WORKSPACE_SET_ACTIVE_VIEW) {
            let resolvedViewId = normalizeNullableString(meta.viewId);
            if (resolvedViewId == null || resolvedContextId == null || typeof tabbedPane.applyIntent !== 'function') {
                return {
                    index: index,
                    name: name,
                    ok: false,
                    errors: [{index: index, code: 'EXECUTION_FAILED', message: 'Failed to switch workspace view "' + meta.viewId + '"'}]
                };
            }

            let changed = tabbedPane.applyIntent(TABBED_PANE_UPDATE_TAB, {
                tabId: resolvedContextId,
                patch: {
                    contextData: {
                        activeViewId: resolvedViewId
                    }
                }
            });

            if (!changed) {
                return {
                    index: index,
                    name: name,
                    ok: false,
                    errors: [{index: index, code: 'EXECUTION_FAILED', message: 'Failed to switch workspace view "' + meta.viewId + '"'}]
                };
            }

            syncHostedComponentActiveView(tabbedPane, resolvedContextId, resolvedViewId);

            return {
                index: index,
                name: name,
                ok: true,
                resolvedContextId: resolvedContextId,
                resolvedViewId: resolvedViewId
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
