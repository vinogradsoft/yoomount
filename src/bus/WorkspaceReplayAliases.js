export const ACTIVE_CONTEXT_ALIAS = '@active';
export const LAST_OPENED_CONTEXT_ALIAS = '@last-opened';
export const OPEN_CONTEXT_ALIAS_PREFIX = '@open:';

export const WORKSPACE_REPLAY_CONTEXT_ALIASES = Object.freeze({
    ACTIVE: ACTIVE_CONTEXT_ALIAS,
    LAST_OPENED: LAST_OPENED_CONTEXT_ALIAS,
    OPEN_PREFIX: OPEN_CONTEXT_ALIAS_PREFIX
});

export function isOpenContextAlias(value) {
    return typeof value === 'string' && value.startsWith(OPEN_CONTEXT_ALIAS_PREFIX);
}

export function isWorkspaceReplayAlias(value) {
    return value === ACTIVE_CONTEXT_ALIAS ||
        value === LAST_OPENED_CONTEXT_ALIAS ||
        isOpenContextAlias(value);
}
