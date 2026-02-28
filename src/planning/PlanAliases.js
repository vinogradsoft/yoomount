import {
    ACTIVE_CONTEXT_ALIAS,
    LAST_OPENED_CONTEXT_ALIAS,
    OPEN_CONTEXT_ALIAS_PREFIX,
    WORKSPACE_REPLAY_CONTEXT_ALIASES,
    isOpenContextAlias,
    isWorkspaceReplayAlias
} from "../bus/WorkspaceReplayAliases";

function normalizeNullableString(value) {
    return typeof value === 'string' && value.length > 0 ? value : null;
}

function normalizeContextIds(ids) {
    if (!Array.isArray(ids)) {
        return [];
    }

    let normalized = [];
    for (let i = 0; i < ids.length; i++) {
        let id = normalizeNullableString(ids[i]);
        if (id != null) {
            normalized.push(id);
        }
    }
    return normalized;
}

export {ACTIVE_CONTEXT_ALIAS, LAST_OPENED_CONTEXT_ALIAS, OPEN_CONTEXT_ALIAS_PREFIX, WORKSPACE_REPLAY_CONTEXT_ALIASES};

export function resolveContextReference(meta) {
    if (meta == null || typeof meta !== 'object') {
        return null;
    }

    let contextRef = normalizeNullableString(meta.contextRef);
    if (contextRef != null) {
        return contextRef;
    }

    let contextAlias = normalizeNullableString(meta.contextAlias);
    if (contextAlias != null) {
        return contextAlias;
    }

    return normalizeNullableString(meta.contextId);
}

export function isPlanningAlias(value) {
    return isWorkspaceReplayAlias(value);
}

export function createPlanAliasState({activeContextId = null, openContextIds = []} = {}) {
    let normalizedOpenContextIds = normalizeContextIds(openContextIds);
    let normalizedActiveContextId = normalizeNullableString(activeContextId);

    if (normalizedActiveContextId != null && normalizedOpenContextIds.indexOf(normalizedActiveContextId) === -1) {
        normalizedOpenContextIds.push(normalizedActiveContextId);
    }

    return {
        nextOpenIndex: 0,
        openContextIds: normalizedOpenContextIds.slice(),
        activeContextId: normalizedActiveContextId,
        aliasToContextId: new Map(),
        lastOpenedAlias: null
    };
}

export function createSyntheticContextId(state) {
    return "__plan_ctx_" + (state.nextOpenIndex + 1);
}

export function createOpenAlias(index) {
    return OPEN_CONTEXT_ALIAS_PREFIX + index;
}

export function createAndAssignOpenAlias(state, contextId, explicitAlias = null) {
    let alias = normalizeNullableString(explicitAlias);
    if (alias == null) {
        let nextIndex = state.nextOpenIndex + 1;
        alias = createOpenAlias(nextIndex);
    }

    if (!isOpenContextAlias(alias)) {
        return null;
    }

    state.nextOpenIndex = Math.max(state.nextOpenIndex, Number(alias.slice(OPEN_CONTEXT_ALIAS_PREFIX.length)) || 0);
    state.aliasToContextId.set(alias, contextId);
    state.lastOpenedAlias = alias;
    return alias;
}

export function resolveAliasContextId(state, reference) {
    if (reference === ACTIVE_CONTEXT_ALIAS) {
        return state.activeContextId;
    }
    if (reference === LAST_OPENED_CONTEXT_ALIAS) {
        if (state.lastOpenedAlias == null) {
            return null;
        }
        return state.aliasToContextId.get(state.lastOpenedAlias) || null;
    }
    if (isOpenContextAlias(reference)) {
        return state.aliasToContextId.get(reference) || null;
    }
    return null;
}

export function resolvePlanContextId(state, reference) {
    let normalized = normalizeNullableString(reference);
    if (normalized == null) {
        return null;
    }
    if (isPlanningAlias(normalized)) {
        return resolveAliasContextId(state, normalized);
    }
    return normalized;
}

export function removeContextFromAliasState(state, contextId) {
    let normalized = normalizeNullableString(contextId);
    if (normalized == null) {
        return false;
    }

    let index = state.openContextIds.indexOf(normalized);
    if (index !== -1) {
        state.openContextIds.splice(index, 1);
    }

    let aliasKeys = Array.from(state.aliasToContextId.keys());
    for (let i = 0; i < aliasKeys.length; i++) {
        let key = aliasKeys[i];
        if (state.aliasToContextId.get(key) === normalized) {
            state.aliasToContextId.delete(key);
            if (state.lastOpenedAlias === key) {
                state.lastOpenedAlias = null;
            }
        }
    }

    if (state.activeContextId === normalized) {
        if (state.openContextIds.length === 0) {
            state.activeContextId = null;
        } else {
            let nextIndex = index >= state.openContextIds.length ? state.openContextIds.length - 1 : index;
            state.activeContextId = state.openContextIds[nextIndex];
        }
    }

    return true;
}

export function openContextInAliasState(state, contextId, explicitAlias = null) {
    let normalized = normalizeNullableString(contextId);
    if (normalized == null) {
        return null;
    }

    if (state.openContextIds.indexOf(normalized) === -1) {
        state.openContextIds.push(normalized);
    }

    state.activeContextId = normalized;
    return createAndAssignOpenAlias(state, normalized, explicitAlias);
}

export function selectContextInAliasState(state, contextId) {
    let normalized = normalizeNullableString(contextId);
    if (normalized == null) {
        return false;
    }
    if (state.openContextIds.indexOf(normalized) === -1) {
        return false;
    }
    state.activeContextId = normalized;
    return true;
}
