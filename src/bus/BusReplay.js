import {WORKSPACE_SELECT_CONTEXT} from "../components/WorkspaceIntentNames";
import {DEFAULT_MACRO_RECORD_ALLOWLIST} from "./BusRecorder";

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

    if (item.normalizedName === WORKSPACE_SELECT_CONTEXT) {
        let contextId = resolveContextId(raw);
        if (contextId == null) {
            return 'WORKSPACE_SELECT_CONTEXT requires meta.contextId';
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
    for (let i = 0; i < normalized.plan.length; i++) {
        let item = normalized.plan[i];
        let error = validateReplayPlanItem(bus, item);
        if (error != null) {
            validationErrors.push({
                index: item.index,
                normalizedName: item.normalizedName,
                error: error
            });
        }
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
        sender.sendMessage(cloneValue(item.raw));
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
