import {
    normalizeWorkspaceHostCapabilityQuery,
    resolveWorkspaceHostCapability
} from "./WorkspaceHostCapabilityResolution";

function normalizeNullableString(value) {
    return typeof value === 'string' && value.length > 0 ? value : null;
}

function normalizeText(value) {
    return typeof value === 'string' ? value : '';
}

function normalizeNullable(value) {
    return typeof value === 'undefined' ? null : value;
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

function normalizeViewDescriptor(input) {
    if (typeof input === 'string') {
        let viewId = normalizeNullableString(input);
        if (viewId == null) {
            return null;
        }
        return {
            viewId: viewId,
            type: null,
            providerName: null
        };
    }

    if (input == null || typeof input !== 'object') {
        return null;
    }

    let viewId = normalizeNullableString(input.viewId);
    if (viewId == null) {
        return null;
    }

    return {
        viewId: viewId,
        type: normalizeNullableString(input.type),
        providerName: normalizeNullableString(input.providerName)
    };
}

function hasOwn(value, propertyName) {
    return value != null
        && typeof value === 'object'
        && Object.prototype.hasOwnProperty.call(value, propertyName);
}

function readContextData(descriptor) {
    if (descriptor == null || typeof descriptor !== 'object') {
        return {};
    }
    if (descriptor.contextData == null || typeof descriptor.contextData !== 'object') {
        return {};
    }
    return descriptor.contextData;
}

function readHostedPlanningDescriptor(hosted) {
    if (hosted == null
        || typeof hosted !== 'object'
        || typeof hosted.getPlanningContextDescriptor !== 'function') {
        return {};
    }

    let descriptor = hosted.getPlanningContextDescriptor();
    return descriptor != null && typeof descriptor === 'object'
        ? cloneValue(descriptor)
        : {};
}

function readActiveViewId(input) {
    if (input == null || typeof input !== 'object') {
        return null;
    }
    return normalizeNullableString(input.activeViewId) || normalizeNullableString(input.viewId);
}

export default class ExecutionContextResolver {

    constructor({
        workspaceHost = null,
        capabilityResolver = null,
        workspaceHostCapabilityQuery = null
    } = {}) {
        this.workspaceHost = workspaceHost;
        this.capabilityResolver = capabilityResolver;
        this.workspaceHostCapabilityQuery = normalizeWorkspaceHostCapabilityQuery(workspaceHostCapabilityQuery);
    }

    setWorkspaceHost(workspaceHost) {
        this.workspaceHost = workspaceHost || null;
    }

    getWorkspaceHost() {
        return this.workspaceHost;
    }

    setCapabilityResolver(capabilityResolver) {
        this.capabilityResolver = capabilityResolver || null;
    }

    getCapabilityResolver() {
        return this.capabilityResolver;
    }

    setWorkspaceHostCapabilityQuery(query = null) {
        this.workspaceHostCapabilityQuery = normalizeWorkspaceHostCapabilityQuery(query);
    }

    getWorkspaceHostCapabilityQuery() {
        return normalizeWorkspaceHostCapabilityQuery(this.workspaceHostCapabilityQuery);
    }

    resolveWorkspaceHost() {
        let workspaceHost = this.getWorkspaceHost();
        if (workspaceHost != null) {
            return workspaceHost;
        }

        return resolveWorkspaceHostCapability(
            this.getCapabilityResolver(),
            this.getWorkspaceHostCapabilityQuery()
        );
    }

    getSnapshotHistoryRuntime() {
        let workspaceHost = this.resolveWorkspaceHost();
        return workspaceHost != null && typeof workspaceHost.getSnapshotHistoryRuntime === 'function'
            ? workspaceHost.getSnapshotHistoryRuntime()
            : null;
    }

    getContextDescriptors() {
        let workspaceHost = this.resolveWorkspaceHost();
        if (workspaceHost == null || typeof workspaceHost.getContextDescriptors !== 'function') {
            return [];
        }
        let descriptors = workspaceHost.getContextDescriptors();
        return Array.isArray(descriptors) ? descriptors : [];
    }

    getSelectedContextId() {
        let workspaceHost = this.resolveWorkspaceHost();
        if (workspaceHost != null && typeof workspaceHost.getActiveContextId === 'function') {
            return normalizeNullableString(workspaceHost.getActiveContextId());
        }
        return null;
    }

    resolveContextId({contextId = null} = {}) {
        return normalizeNullableString(contextId) || this.getSelectedContextId();
    }

    resolveContextDescriptor(options = {}) {
        let contextId = this.resolveContextId(options);
        if (contextId == null) {
            return null;
        }

        let descriptors = this.getContextDescriptors();
        for (let i = 0; i < descriptors.length; i++) {
            let descriptor = descriptors[i];
            if (descriptor != null && descriptor.contextId === contextId) {
                return descriptor;
            }
        }

        return null;
    }

    resolveHostedComponent(options = {}) {
        let contextId = this.resolveContextId(options);
        let workspaceHost = this.resolveWorkspaceHost();
        if (contextId == null || workspaceHost == null) {
            return null;
        }

        if (typeof workspaceHost.getContextApi === 'function') {
            let contextApi = workspaceHost.getContextApi(contextId);
            if (contextApi != null && typeof contextApi.getContextComponent === 'function') {
                return contextApi.getContextComponent();
            }
        }

        if (typeof workspaceHost.getContextComponent === 'function') {
            return workspaceHost.getContextComponent(contextId);
        }

        return null;
    }

    resolveHostedPlanningDescriptor({contextId = null, hosted = null} = {}) {
        let resolvedHosted = hosted || this.resolveHostedComponent({contextId: contextId});
        return readHostedPlanningDescriptor(resolvedHosted);
    }

    resolveActiveViewId({contextId = null, descriptor = null, hosted = null, hostedDescriptor = null} = {}) {
        let normalizedContextId = this.resolveContextId({contextId: contextId});
        let resolvedDescriptor = descriptor || this.resolveContextDescriptor({contextId: normalizedContextId});
        let contextData = readContextData(resolvedDescriptor);

        let activeViewId = normalizeNullableString(contextData.activeViewId);
        if (activeViewId != null) {
            return activeViewId;
        }

        let resolvedHosted = hosted || this.resolveHostedComponent({contextId: normalizedContextId});
        let planningDescriptor = hostedDescriptor || readHostedPlanningDescriptor(resolvedHosted);
        activeViewId = readActiveViewId(planningDescriptor);
        if (activeViewId != null) {
            return activeViewId;
        }

        if (resolvedHosted != null && typeof resolvedHosted.getActiveViewId === 'function') {
            activeViewId = normalizeNullableString(resolvedHosted.getActiveViewId());
            if (activeViewId != null) {
                return activeViewId;
            }
        }
        if (resolvedHosted != null && typeof resolvedHosted.getViewId === 'function') {
            activeViewId = normalizeNullableString(resolvedHosted.getViewId());
            if (activeViewId != null) {
                return activeViewId;
            }
        }
        if (resolvedHosted != null && Object.prototype.hasOwnProperty.call(resolvedHosted, 'activeViewId')) {
            activeViewId = normalizeNullableString(resolvedHosted.activeViewId);
            if (activeViewId != null) {
                return activeViewId;
            }
        }

        return null;
    }

    resolveContext(options = {}) {
        let contextId = this.resolveContextId(options);
        let descriptor = this.resolveContextDescriptor({contextId: contextId});
        if (contextId == null || descriptor == null) {
            return null;
        }

        let contextData = readContextData(descriptor);
        let hosted = this.resolveHostedComponent({contextId: contextId});
        let resourceRef = normalizeNullableString(contextData.resourceRef);
        let projectData = contextData.projectData != null && typeof contextData.projectData === 'object'
            ? cloneValue(contextData.projectData)
            : null;
        let documentSessionId = normalizeNullableString(contextData.documentSessionId);
        let documentType = normalizeNullableString(contextData.documentType);
        let stateRef = normalizeNullable(contextData.stateRef);
        let hostedPlanningDescriptor = readHostedPlanningDescriptor(hosted);

        if (resourceRef == null) {
            resourceRef = normalizeNullableString(hostedPlanningDescriptor.resourceRef);
        }
        if (projectData == null && hostedPlanningDescriptor.projectData != null && typeof hostedPlanningDescriptor.projectData === 'object') {
            projectData = cloneValue(hostedPlanningDescriptor.projectData);
        }
        if (documentSessionId == null) {
            documentSessionId = normalizeNullableString(hostedPlanningDescriptor.documentSessionId);
        }
        if (documentType == null) {
            documentType = normalizeNullableString(hostedPlanningDescriptor.documentType);
        }
        if (stateRef == null && hasOwn(hostedPlanningDescriptor, 'stateRef')) {
            stateRef = cloneValue(hostedPlanningDescriptor.stateRef);
        }

        if (resourceRef == null && hosted != null && typeof hosted.getResourceRef === 'function') {
            resourceRef = normalizeNullableString(hosted.getResourceRef());
        }
        if (projectData == null && hosted != null && typeof hosted.getProjectData === 'function') {
            let hostedProjectData = hosted.getProjectData();
            projectData = hostedProjectData != null && typeof hostedProjectData === 'object'
                ? cloneValue(hostedProjectData)
                : null;
        }
        if (documentSessionId == null && hosted != null && typeof hosted.getSessionId === 'function') {
            documentSessionId = normalizeNullableString(hosted.getSessionId());
        }
        if (documentType == null && hosted != null && typeof hosted.getDocumentType === 'function') {
            documentType = normalizeNullableString(hosted.getDocumentType());
        }

        return {
            id: contextId,
            label: normalizeText(descriptor.label),
            icon: normalizeNullable(descriptor.icon),
            tooltip: normalizeNullable(descriptor.tooltip),
            resourceRef: resourceRef,
            projectData: projectData,
            stateRef: stateRef,
            documentSessionId: documentSessionId,
            documentType: documentType,
            activeViewId: this.resolveActiveViewId({
                contextId: contextId,
                descriptor: descriptor,
                hosted: hosted,
                hostedDescriptor: hostedPlanningDescriptor
            }),
            disabled: descriptor.disabled === true,
            dirty: hasOwn(descriptor, 'dirty')
                ? descriptor.dirty === true
                : hostedPlanningDescriptor.dirty === true || hostedPlanningDescriptor.draftDirty === true
        };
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
        let context = this.resolveContext({contextId: contextId});
        let hosted = this.resolveHostedComponent({contextId: contextId});
        let hostedPlanningDescriptor = readHostedPlanningDescriptor(hosted);
        let selection = null;
        if (hasOwn(hostedPlanningDescriptor, 'selection')) {
            selection = cloneValue(hostedPlanningDescriptor.selection);
        } else if (hosted != null && typeof hosted.getSelection === 'function') {
            selection = cloneValue(hosted.getSelection());
        }
        let draftDirty = context != null && typeof context.dirty === 'boolean'
            ? context.dirty
            : null;

        if (draftDirty == null && hosted != null && typeof hosted.isDirty === 'function') {
            draftDirty = hosted.isDirty() === true;
        }

        return {
            contextId: contextId,
            activeViewId: this.resolveActiveViewId({
                contextId: contextId,
                hosted: hosted,
                hostedDescriptor: hostedPlanningDescriptor
            }),
            selection: selection,
            draftDirty: draftDirty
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

    resolveRegisteredViews({contextId = null} = {}) {
        let viewMap = new Map();
        let addView = function (candidate) {
            let view = normalizeViewDescriptor(candidate);
            if (view == null || viewMap.has(view.viewId)) {
                return;
            }
            viewMap.set(view.viewId, view);
        };

        let workspaceHost = this.resolveWorkspaceHost();
        if (workspaceHost != null && typeof workspaceHost.getEditorViews === 'function') {
            let editorViews = workspaceHost.getEditorViews();
            if (Array.isArray(editorViews)) {
                for (let i = 0; i < editorViews.length; i++) {
                    addView(editorViews[i]);
                }
            }
        }

        let descriptors = this.getContextDescriptors();
        for (let i = 0; i < descriptors.length; i++) {
            let contextData = readContextData(descriptors[i]);

            if (Array.isArray(contextData.views)) {
                for (let j = 0; j < contextData.views.length; j++) {
                    addView(contextData.views[j]);
                }
            }

            let activeViewId = normalizeNullableString(contextData.activeViewId);
            if (activeViewId != null) {
                addView(activeViewId);
            }
        }

        let hosted = this.resolveHostedComponent({contextId: contextId});
        let hostedPlanningDescriptor = readHostedPlanningDescriptor(hosted);
        let hostedViews = Array.isArray(hostedPlanningDescriptor.views)
            ? hostedPlanningDescriptor.views
            : Array.isArray(hostedPlanningDescriptor.availableViews)
                ? hostedPlanningDescriptor.availableViews
                : [];
        for (let i = 0; i < hostedViews.length; i++) {
            addView(hostedViews[i]);
        }

        if (hosted != null && typeof hosted.getAvailableViews === 'function') {
            let availableViews = hosted.getAvailableViews();
            if (Array.isArray(availableViews)) {
                for (let i = 0; i < availableViews.length; i++) {
                    addView(availableViews[i]);
                }
            }
        }

        let activeViewId = this.resolveActiveViewId({
            contextId: contextId,
            hosted: hosted,
            hostedDescriptor: hostedPlanningDescriptor
        });
        if (activeViewId != null) {
            addView(activeViewId);
        }

        return Array.from(viewMap.values());
    }

    resolvePlanningContext(options = {}) {
        let contextId = this.resolveContextId(options);
        let context = this.resolveContext({contextId: contextId});
        let snapshotMeta = this.resolveSnapshotMeta({contextId: contextId});
        let editorState = this.resolveEditorState({contextId: contextId});
        let openContextIds = this.getContextDescriptors().map(function (descriptor) {
            return descriptor.contextId;
        }).filter(function (id) {
            return typeof id === 'string' && id.length > 0;
        });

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
                    activeContextId: this.getSelectedContextId(),
                    activeViewId: editorState.activeViewId,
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
