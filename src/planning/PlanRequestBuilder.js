import {
    WORKSPACE_CLOSE_ACTIVE_CONTEXT,
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW
} from "./WorkspacePlanningIntentNames";
import ExecutionContextResolver from "./ExecutionContextResolver";

export const DEFAULT_PLANNING_INTENTS = Object.freeze([
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW,
    WORKSPACE_CLOSE_ACTIVE_CONTEXT
]);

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

function createRequestId() {
    return 'plan-req-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

function normalizeGoal(goal) {
    if (typeof goal === 'string' && goal.length > 0) {
        return {
            type: 'user-task',
            text: goal
        };
    }

    if (goal != null && typeof goal === 'object') {
        return {
            type: normalizeNullableString(goal.type) || 'user-task',
            text: normalizeNullableString(goal.text) || ''
        };
    }

    return {
        type: 'user-task',
        text: ''
    };
}

function normalizeHistory(history) {
    if (!Array.isArray(history)) {
        return [];
    }

    let items = [];
    for (let i = 0; i < history.length; i++) {
        let entry = history[i];
        if (typeof entry === 'string' && entry.length > 0) {
            items.push({name: entry});
            continue;
        }
        if (entry != null && typeof entry === 'object') {
            let name = normalizeNullableString(entry.name);
            if (name != null) {
                items.push({name: name});
            }
        }
    }
    return items;
}

function normalizeCapabilities(capabilities, resolvedViews) {
    let input = capabilities != null && typeof capabilities === 'object' ? capabilities : {};
    let intents = Array.isArray(input.intents) && input.intents.length > 0
        ? input.intents.filter(function (name) {
            return typeof name === 'string' && name.length > 0;
        })
        : DEFAULT_PLANNING_INTENTS.slice();

    return {
        intents: intents,
        views: cloneValue(Array.isArray(input.views) && input.views.length > 0 ? input.views : resolvedViews),
        readOnly: input.readOnly === true
    };
}

export default class PlanRequestBuilder {

    constructor({resolver = null} = {}) {
        this.resolver = resolver || new ExecutionContextResolver();
    }

    setResolver(resolver) {
        this.resolver = resolver;
    }

    getResolver() {
        return this.resolver;
    }

    build({
        requestId = null,
        sessionId = null,
        goal = null,
        contextId = null,
        history = [],
        capabilities = null
    } = {}) {
        let resolver = this.getResolver();
        let resolved = resolver != null && typeof resolver.resolvePlanningContext === 'function'
            ? resolver.resolvePlanningContext({contextId: contextId})
            : null;
        let views = resolver != null && typeof resolver.resolveRegisteredViews === 'function'
            ? resolver.resolveRegisteredViews({contextId: contextId})
            : null;
        let normalizedViews = Array.isArray(views) ? views : [];
        let scope = resolved != null ? cloneValue(resolved.scope) : {
            workspace: {
                activeContextId: null,
                activeViewId: null,
                openContextIds: []
            },
            selection: null
        };
        let refs = resolved != null ? cloneValue(resolved.refs) : {
            contextId: null,
            resourceRef: null,
            snapshotId: null
        };
        let stateDigest = resolved != null ? cloneValue(resolved.stateDigest) : {
            kind: null,
            title: null,
            resourceRef: null,
            source: null,
            menuPath: null,
            contentType: null,
            pluginName: null,
            activeViewId: null,
            snapshotId: null,
            snapshotMessageKey: null
        };

        return {
            requestId: normalizeNullableString(requestId) || createRequestId(),
            sessionId: normalizeNullableString(sessionId),
            goal: normalizeGoal(goal),
            scope: scope,
            refs: refs,
            stateDigest: stateDigest,
            capabilities: normalizeCapabilities(capabilities, normalizedViews),
            history: normalizeHistory(history)
        };
    }
}
