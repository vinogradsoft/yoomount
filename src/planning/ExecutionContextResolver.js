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

export default class ExecutionContextResolver {

    constructor(tabbedPane = null) {
        this.tabbedPane = tabbedPane;
    }

    setTabbedPane(tabbedPane) {
        this.tabbedPane = tabbedPane;
    }

    getTabbedPane() {
        return this.tabbedPane;
    }

    getWorkspaceRuntime() {
        let tabbedPane = this.getTabbedPane();
        return tabbedPane != null && typeof tabbedPane.getWorkspaceRuntime === 'function'
            ? tabbedPane.getWorkspaceRuntime()
            : null;
    }

    getEditorHostRuntime() {
        let tabbedPane = this.getTabbedPane();
        return tabbedPane != null && typeof tabbedPane.getEditorHostRuntime === 'function'
            ? tabbedPane.getEditorHostRuntime()
            : null;
    }

    getSnapshotHistoryRuntime() {
        let tabbedPane = this.getTabbedPane();
        return tabbedPane != null && typeof tabbedPane.getSnapshotHistoryRuntime === 'function'
            ? tabbedPane.getSnapshotHistoryRuntime()
            : null;
    }

    resolveContextId({contextId = null} = {}) {
        let normalized = normalizeNullableString(contextId);
        if (normalized != null) {
            return normalized;
        }

        let runtime = this.getWorkspaceRuntime();
        return runtime != null && typeof runtime.getActiveContextId === 'function'
            ? runtime.getActiveContextId()
            : null;
    }

    resolveContext(options = {}) {
        let runtime = this.getWorkspaceRuntime();
        let contextId = this.resolveContextId(options);
        if (runtime == null || contextId == null || typeof runtime.getContext !== 'function') {
            return null;
        }
        return runtime.getContext(contextId);
    }

    resolveSnapshotMeta(options = {}) {
        let historyRuntime = this.getSnapshotHistoryRuntime();
        let contextId = this.resolveContextId(options);
        if (historyRuntime == null || contextId == null || typeof historyRuntime.getCurrentContextId !== 'function') {
            return null;
        }

        if (historyRuntime.getCurrentContextId() !== contextId) {
            return null;
        }

        let snapshot = typeof historyRuntime.getCurrentSnapshot === 'function'
            ? historyRuntime.getCurrentSnapshot()
            : null;
        if (snapshot == null) {
            return null;
        }

        let time = typeof snapshot.getTime === 'function'
            ? snapshot.getTime()
            : null;
        let messageKey = typeof snapshot.getMessageKey === 'function'
            ? snapshot.getMessageKey()
            : null;

        return {
            snapshotId: time != null ? String(time) : null,
            snapshotTime: time,
            messageKey: normalizeNullableString(messageKey),
            state: typeof snapshot.getState === 'function' ? cloneValue(snapshot.getState()) : null
        };
    }

    resolveEditorState(options = {}) {
        let contextId = this.resolveContextId(options);
        let hostRuntime = this.getEditorHostRuntime();
        return {
            contextId: contextId,
            activeViewId: hostRuntime != null && typeof hostRuntime.getActiveViewId === 'function'
                ? normalizeNullableString(hostRuntime.getActiveViewId())
                : null,
            selection: null,
            draftDirty: null
        };
    }

    resolveStateDigest(options = {}) {
        let context = this.resolveContext(options);
        let snapshotMeta = this.resolveSnapshotMeta(options);
        let snapshotState = snapshotMeta != null && snapshotMeta.state != null && typeof snapshotMeta.state === 'object'
            ? snapshotMeta.state
            : {};
        let snapshotStateMeta = snapshotState.meta != null && typeof snapshotState.meta === 'object'
            ? snapshotState.meta
            : {};
        let projectData = context != null && context.projectData != null && typeof context.projectData === 'object'
            ? context.projectData
            : {};
        let payload = projectData.dndPayload != null && typeof projectData.dndPayload === 'object'
            ? projectData.dndPayload
            : {};

        return {
            kind: normalizeNullableString(snapshotState.kind),
            title: normalizeNullableString(snapshotState.title) || normalizeNullableString(context != null ? context.label : null),
            resourceRef: normalizeNullableString(snapshotState.resourceRef) || normalizeNullableString(context != null ? context.resourceRef : null),
            source: normalizeNullableString(snapshotStateMeta.source) || normalizeNullableString(projectData.source),
            menuPath: normalizeNullableString(snapshotStateMeta.menuPath) || normalizeNullableString(projectData.menuPath),
            contentType: normalizeNullableString(snapshotStateMeta.contentType) || normalizeNullableString(projectData.dndContentType),
            pluginName: normalizeNullableString(snapshotStateMeta.pluginName) || normalizeNullableString(payload.pluginName),
            activeViewId: normalizeNullableString(context != null ? context.activeViewId : null),
            snapshotId: snapshotMeta != null ? snapshotMeta.snapshotId : null,
            snapshotMessageKey: snapshotMeta != null ? snapshotMeta.messageKey : null
        };
    }

    resolvePlanningContext(options = {}) {
        let contextId = this.resolveContextId(options);
        let context = this.resolveContext({contextId: contextId});
        let runtime = this.getWorkspaceRuntime();
        let hostRuntime = this.getEditorHostRuntime();
        let snapshotMeta = this.resolveSnapshotMeta({contextId: contextId});
        let editorState = this.resolveEditorState({contextId: contextId});
        let openContextIds = runtime != null && typeof runtime.getContexts === 'function'
            ? runtime.getContexts().map(function (item) {
                return item.id;
            })
            : [];

        return {
            contextId: contextId,
            context: context != null ? cloneValue(context) : null,
            refs: {
                contextId: contextId,
                resourceRef: normalizeNullableString(context != null ? context.resourceRef : null),
                snapshotId: snapshotMeta != null ? snapshotMeta.snapshotId : null
            },
            scope: {
                workspace: {
                    activeContextId: runtime != null && typeof runtime.getActiveContextId === 'function'
                        ? runtime.getActiveContextId()
                        : null,
                    activeViewId: hostRuntime != null && typeof hostRuntime.getActiveViewId === 'function'
                        ? normalizeNullableString(hostRuntime.getActiveViewId())
                        : null,
                    openContextIds: openContextIds
                },
                selection: editorState.selection
            },
            stateDigest: this.resolveStateDigest({contextId: contextId}),
            editorState: editorState,
            snapshotMeta: snapshotMeta != null
                ? {
                    snapshotId: snapshotMeta.snapshotId,
                    snapshotTime: snapshotMeta.snapshotTime,
                    messageKey: snapshotMeta.messageKey
                }
                : null
        };
    }
}
