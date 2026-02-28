import {
    WORKSPACE_CLOSE_CONTEXT,
    WORKSPACE_CLOSE_ACTIVE_CONTEXT,
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT
} from "../components/WorkspaceIntentNames";
import {DEFAULT_MACRO_RECORD_ALLOWLIST} from "./BusRecorder";
import {
    ACTIVE_CONTEXT_ALIAS,
    LAST_OPENED_CONTEXT_ALIAS,
    OPEN_CONTEXT_ALIAS_PREFIX,
    WORKSPACE_REPLAY_CONTEXT_ALIASES,
    isOpenContextAlias,
    isWorkspaceReplayAlias
} from "./WorkspaceReplayAliases";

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

function getAllowlist(options = {}) {
    if (Array.isArray(options.allow) && options.allow.length > 0) {
        return new Set(options.allow);
    }
    return new Set(DEFAULT_MACRO_RECORD_ALLOWLIST);
}

function normalizeReplayRecords(records, options = {}) {
    let allowlist = getAllowlist(options);
    let items = Array.isArray(records) ? records : [];
    let plan = [];
    let skipped = [];

    for (let i = 0; i < items.length; i++) {
        let item = items[i];
        let raw = item != null && typeof item === 'object' ? item.raw : null;
        let normalizedName = item != null && typeof item === 'object' ? item.normalizedName : null;

        if (item == null || item.phase !== 'send' || raw == null || raw.head !== 'job') {
            skipped.push({
                index: i,
                reason: 'not-replay-envelope',
                normalizedName: normalizedName
            });
            continue;
        }

        if (!allowlist.has(normalizedName)) {
            skipped.push({
                index: i,
                reason: 'not-allowlisted',
                normalizedName: normalizedName
            });
            continue;
        }

        plan.push({
            index: i,
            normalizedName: normalizedName,
            raw: cloneValue(raw)
        });
    }

    return {
        plan: plan,
        skipped: skipped
    };
}

function getTabbedPane(bus) {
    if (bus == null || typeof bus.getPluginStorage !== 'function') {
        return null;
    }
    let storage = bus.getPluginStorage();
    if (storage == null || typeof storage.getPluginByName !== 'function') {
        return null;
    }
    return storage.getPluginByName('TabbedPane');
}

function getWorkspaceRuntime(tabbedPane) {
    return tabbedPane != null && typeof tabbedPane.getWorkspaceRuntime === 'function'
        ? tabbedPane.getWorkspaceRuntime()
        : null;
}

function getSelectedContextId(tabbedPane) {
    if (tabbedPane != null && typeof tabbedPane.getSelectedTabContextId === 'function') {
        return tabbedPane.getSelectedTabContextId();
    }
    let runtime = getWorkspaceRuntime(tabbedPane);
    return runtime != null && typeof runtime.getActiveContextId === 'function'
        ? runtime.getActiveContextId()
        : null;
}

function getContextCount(tabbedPane) {
    if (tabbedPane != null && typeof tabbedPane.getTabDescriptors === 'function') {
        return tabbedPane.getTabDescriptors().length;
    }
    let runtime = getWorkspaceRuntime(tabbedPane);
    if (runtime != null && typeof runtime.getContexts === 'function') {
        return runtime.getContexts().length;
    }
    return 0;
}

function getMeta(raw) {
    let body = raw != null ? raw.body : null;
    if (body == null || typeof body !== 'object') {
        return null;
    }
    let meta = body.meta;
    if (meta == null || typeof meta !== 'object') {
        return null;
    }
    return meta;
}

function ensureMeta(raw) {
    let body = raw != null ? raw.body : null;
    if (body == null || typeof body !== 'object') {
        return null;
    }
    if (body.meta == null || typeof body.meta !== 'object') {
        body.meta = {};
    }
    return body.meta;
}

function resolveContextAlias(raw) {
    let meta = getMeta(raw);
    return meta != null && typeof meta.contextAlias === 'string' && meta.contextAlias.length > 0
        ? meta.contextAlias
        : null;
}

function getContextReference(raw) {
    return {
        contextId: resolveContextId(raw),
        contextAlias: resolveContextAlias(raw)
    };
}

function createValidationState(bus) {
    let tabbedPane = getTabbedPane(bus);
    let count = getContextCount(tabbedPane);

    return {
        contextCount: count,
        nextOpenIndex: 0,
        knownAliases: new Set(),
        lastOpenedAlias: null,
        activeAvailable: count > 0
    };
}

function createReplayState(bus) {
    return {
        tabbedPane: getTabbedPane(bus),
        nextOpenIndex: 0,
        aliasToContextId: new Map(),
        lastOpenedAlias: null,
        activeContextId: getSelectedContextId(getTabbedPane(bus))
    };
}

function getReplaySnapshot(state) {
    return {
        count: getContextCount(state.tabbedPane),
        activeContextId: getSelectedContextId(state.tabbedPane)
    };
}

function createOpenAlias(state, raw) {
    let existing = resolveContextAlias(raw);
    if (typeof existing === 'string' && existing.length > 0) {
        return existing;
    }
    state.nextOpenIndex += 1;
    return OPEN_CONTEXT_ALIAS_PREFIX + state.nextOpenIndex;
}

function validateContextAlias(state, alias) {
    if (alias === ACTIVE_CONTEXT_ALIAS) {
        return state.activeAvailable ? null : 'Active workspace context is required for alias "@active"';
    }
    if (alias === LAST_OPENED_CONTEXT_ALIAS) {
        return state.lastOpenedAlias != null ? null : 'Alias "@last-opened" is not available';
    }
    if (isOpenContextAlias(alias)) {
        return state.knownAliases.has(alias)
            ? null
            : 'Workspace alias "' + alias + '" is not available for replay';
    }
    return isWorkspaceReplayAlias(alias)
        ? null
        : 'Unsupported workspace alias "' + alias + '"';
}

function updateValidationStateForItem(item, state) {
    if (item.normalizedName === WORKSPACE_OPEN_CONTEXT) {
        let alias = createOpenAlias(state, item.raw);
        state.knownAliases.add(alias);
        state.lastOpenedAlias = alias;
        state.contextCount += 1;
        state.activeAvailable = true;
        return;
    }

    if (item.normalizedName === WORKSPACE_SELECT_CONTEXT) {
        state.activeAvailable = state.contextCount > 0;
        return;
    }

    if (item.normalizedName === WORKSPACE_CLOSE_CONTEXT || item.normalizedName === WORKSPACE_CLOSE_ACTIVE_CONTEXT) {
        let alias = resolveContextAlias(item.raw);
        if (alias != null && isOpenContextAlias(alias)) {
            state.knownAliases.delete(alias);
            if (state.lastOpenedAlias === alias) {
                state.lastOpenedAlias = null;
            }
        }
        state.contextCount = Math.max(0, state.contextCount - 1);
        state.activeAvailable = state.contextCount > 0;
    }
}

function resolveReplayContextAlias(state, alias) {
    if (alias === ACTIVE_CONTEXT_ALIAS) {
        return state.activeContextId;
    }
    if (alias === LAST_OPENED_CONTEXT_ALIAS) {
        if (state.lastOpenedAlias == null) {
            return null;
        }
        return state.aliasToContextId.get(state.lastOpenedAlias) || null;
    }
    if (isOpenContextAlias(alias)) {
        return state.aliasToContextId.get(alias) || null;
    }
    return null;
}

function pruneReplayAliases(state) {
    let runtime = getWorkspaceRuntime(state.tabbedPane);
    if (runtime == null || typeof runtime.getContext !== 'function') {
        return;
    }

    Array.from(state.aliasToContextId.entries()).forEach(function ([alias, contextId]) {
        if (runtime.getContext(contextId) != null) {
            return;
        }
        state.aliasToContextId.delete(alias);
        if (state.lastOpenedAlias === alias) {
            state.lastOpenedAlias = null;
        }
    });
}

function buildReplayEnvelope(item, state) {
    let raw = cloneValue(item.raw);
    let meta = ensureMeta(raw);
    let openAlias = null;

    if (item.normalizedName === WORKSPACE_OPEN_CONTEXT) {
        openAlias = createOpenAlias(state, raw);
        meta.contextAlias = openAlias;
    }

    if (item.normalizedName === WORKSPACE_SELECT_CONTEXT || item.normalizedName === WORKSPACE_CLOSE_CONTEXT) {
        let alias = resolveContextAlias(raw);
        if (alias != null) {
            let contextId = resolveReplayContextAlias(state, alias);
            if (contextId == null) {
                throw new Error('Workspace alias "' + alias + '" could not be resolved during replay');
            }
            meta.contextId = contextId;
        }
    }

    if (item.normalizedName === WORKSPACE_CLOSE_ACTIVE_CONTEXT) {
        meta.contextAlias = ACTIVE_CONTEXT_ALIAS;
    }

    return {
        raw: raw,
        openAlias: openAlias
    };
}

function waitFor(fn, {timeoutMs = 2000, intervalMs = 20, label = 'condition'} = {}) {
    let startedAt = Date.now();

    return new Promise(function (resolve, reject) {
        let tick = async function () {
            try {
                let result = await fn();
                if (result) {
                    resolve(result);
                    return;
                }
            } catch (error) {
                reject(error);
                return;
            }

            if (Date.now() - startedAt >= timeoutMs) {
                reject(new Error('Timeout while waiting for ' + label));
                return;
            }

            setTimeout(tick, intervalMs);
        };

        tick();
    });
}

async function waitForReplayEffect(state, item, beforeSnapshot, sentContextId = null) {
    if (state.tabbedPane == null) {
        if (item.normalizedName === WORKSPACE_SELECT_CONTEXT || item.normalizedName === WORKSPACE_CLOSE_CONTEXT || item.normalizedName === WORKSPACE_CLOSE_ACTIVE_CONTEXT) {
            await Promise.resolve();
        }
        return;
    }

    if (item.normalizedName === WORKSPACE_OPEN_CONTEXT) {
        await waitFor(function () {
            return getContextCount(state.tabbedPane) > beforeSnapshot.count;
        }, {
            label: 'workspace open replay effect'
        });
        return;
    }

    if (item.normalizedName === WORKSPACE_SELECT_CONTEXT && sentContextId != null) {
        await waitFor(function () {
            return getSelectedContextId(state.tabbedPane) === sentContextId;
        }, {
            label: 'workspace select replay effect'
        });
        return;
    }

    if (item.normalizedName === WORKSPACE_CLOSE_CONTEXT || item.normalizedName === WORKSPACE_CLOSE_ACTIVE_CONTEXT) {
        await waitFor(function () {
            return getContextCount(state.tabbedPane) < beforeSnapshot.count;
        }, {
            label: 'workspace close replay effect'
        });
    }
}

function syncReplayStateAfterItem(state, item, openAlias = null) {
    if (state.tabbedPane == null) {
        return;
    }

    pruneReplayAliases(state);
    state.activeContextId = getSelectedContextId(state.tabbedPane);

    if (item.normalizedName === WORKSPACE_OPEN_CONTEXT && openAlias != null && state.activeContextId != null) {
        state.aliasToContextId.set(openAlias, state.activeContextId);
        state.lastOpenedAlias = openAlias;
    }

    pruneReplayAliases(state);
}

function resolveContextId(raw) {
    let meta = raw != null && raw.body != null ? raw.body.meta : null;
    if (meta == null || typeof meta !== 'object') {
        return null;
    }
    if (typeof meta.contextId === 'string' && meta.contextId.length > 0) {
        return meta.contextId;
    }
    if (typeof meta.id === 'string' && meta.id.length > 0) {
        return meta.id;
    }
    if (typeof meta.tabId === 'string' && meta.tabId.length > 0) {
        return meta.tabId;
    }
    return null;
}

function validateReplayPlanItem(bus, item) {
    let raw = item.raw;
    if (raw == null || raw.body == null) {
        return null;
    }

    let validationState = arguments.length > 2 ? arguments[2] : createValidationState(bus);
    let reference = getContextReference(raw);

    if (reference.contextAlias != null &&
        (item.normalizedName === WORKSPACE_SELECT_CONTEXT || item.normalizedName === WORKSPACE_CLOSE_CONTEXT)) {
        return validateContextAlias(validationState, reference.contextAlias);
    }

    if (item.normalizedName === WORKSPACE_SELECT_CONTEXT) {
        let contextId = reference.contextId;
        if (contextId == null) {
            return 'WORKSPACE_SELECT_CONTEXT requires meta.contextId or meta.contextAlias';
        }

        let tabbedPane = getTabbedPane(bus);
        if (tabbedPane == null) {
            return 'TabbedPane plugin is required for workspace selection replay';
        }

        let runtime = typeof tabbedPane.getWorkspaceRuntime === 'function'
            ? tabbedPane.getWorkspaceRuntime()
            : null;
        if (runtime == null || typeof runtime.getContext !== 'function') {
            return 'TabbedPane workspace runtime is not available';
        }

        if (runtime.getContext(contextId) == null) {
            return 'Workspace context "' + contextId + '" is not available for replay';
        }
    }

    if (item.normalizedName === WORKSPACE_CLOSE_CONTEXT) {
        let contextId = reference.contextId;
        if (contextId == null && reference.contextAlias == null) {
            return 'WORKSPACE_CLOSE_CONTEXT requires meta.contextId or meta.contextAlias';
        }

        if (reference.contextAlias == null) {
            let tabbedPane = getTabbedPane(bus);
            if (tabbedPane == null) {
                return 'TabbedPane plugin is required for workspace close replay';
            }

            let runtime = getWorkspaceRuntime(tabbedPane);
            if (runtime == null || typeof runtime.getContext !== 'function') {
                return 'TabbedPane workspace runtime is not available';
            }

            if (runtime.getContext(contextId) == null) {
                return 'Workspace context "' + contextId + '" is not available for replay';
            }
        }
    }

    if (item.normalizedName === WORKSPACE_CLOSE_ACTIVE_CONTEXT && validationState.activeAvailable !== true) {
        return 'WORKSPACE_CLOSE_ACTIVE_CONTEXT requires an active workspace context';
    }

    return null;
}

export function createBusReplayPreflight(bus, records, options = {}) {
    let sender = bus != null && typeof bus.getSender === 'function' ? bus.getSender() : null;
    let dispatcherContext = bus != null && typeof bus.getDispatcherContext === 'function'
        ? bus.getDispatcherContext()
        : null;
    let normalized = normalizeReplayRecords(records, options);
    let missingHandlers = [];

    if (dispatcherContext != null) {
        for (let i = 0; i < normalized.plan.length; i++) {
            let item = normalized.plan[i];
            try {
                dispatcherContext.getSupport(item.normalizedName);
            } catch (error) {
                missingHandlers.push({
                    index: item.index,
                    normalizedName: item.normalizedName,
                    error: String(error.message || error)
                });
            }
        }
    }

    let validationErrors = [];
    let validationState = createValidationState(bus);
    for (let i = 0; i < normalized.plan.length; i++) {
        let item = normalized.plan[i];
        let error = validateReplayPlanItem(bus, item, validationState);
        if (error != null) {
            validationErrors.push({
                index: item.index,
                normalizedName: item.normalizedName,
                error: error
            });
        }
        updateValidationStateForItem(item, validationState);
    }

    return {
        senderAvailable: sender != null,
        dispatcherContextAvailable: dispatcherContext != null,
        replayableCount: normalized.plan.length,
        skipped: normalized.skipped,
        missingHandlers: missingHandlers,
        validationErrors: validationErrors,
        ok: sender != null &&
            dispatcherContext != null &&
            normalized.plan.length > 0 &&
            missingHandlers.length === 0 &&
            validationErrors.length === 0
    };
}

export async function replayBusRecords(bus, records, options = {}) {
    let sender = bus != null && typeof bus.getSender === 'function' ? bus.getSender() : null;
    let normalized = normalizeReplayRecords(records, options);
    let preflight = createBusReplayPreflight(bus, records, options);
    let replayState = createReplayState(bus);

    if (!preflight.ok) {
        return {
            preflight: preflight,
            replayedCount: 0,
            replayedNames: [],
            ok: false
        };
    }

    let delayMs = Number.isInteger(options.delayMs) ? options.delayMs : 0;
    let replayedNames = [];

    for (let i = 0; i < normalized.plan.length; i++) {
        let item = normalized.plan[i];
        let beforeSnapshot = getReplaySnapshot(replayState);
        let envelope = buildReplayEnvelope(item, replayState);
        let sentContextId = item.normalizedName === WORKSPACE_SELECT_CONTEXT || item.normalizedName === WORKSPACE_CLOSE_CONTEXT
            ? resolveContextId(envelope.raw)
            : null;

        sender.sendMessage(envelope.raw);
        await waitForReplayEffect(replayState, item, beforeSnapshot, sentContextId);
        syncReplayStateAfterItem(replayState, item, envelope.openAlias);
        replayedNames.push(item.normalizedName);

        if (delayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
    }

    return {
        preflight: preflight,
        replayedCount: replayedNames.length,
        replayedNames: replayedNames,
        ok: true
    };
}

export {WORKSPACE_REPLAY_CONTEXT_ALIASES} from "./WorkspaceReplayAliases";
