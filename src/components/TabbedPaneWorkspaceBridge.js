import {WORKSPACE_INTENTS} from "./WorkspaceIntentNames";

export default class TabbedPaneWorkspaceBridge {

    constructor(tabbedPane) {
        this.tabbedPane = tabbedPane;
        this.acceptMessageMap = {
            [WORKSPACE_INTENTS.OPEN_CONTEXT]: this.openContext.bind(this),
            [WORKSPACE_INTENTS.SELECT_CONTEXT]: this.selectContext.bind(this),
            [WORKSPACE_INTENTS.CLOSE_CONTEXT]: this.closeContext.bind(this),
            [WORKSPACE_INTENTS.CLOSE_ACTIVE_CONTEXT]: this.closeActiveContext.bind(this),
            [WORKSPACE_INTENTS.REGISTER_EDITOR_VIEW]: this.registerEditorView.bind(this),
            [WORKSPACE_INTENTS.UNREGISTER_EDITOR_VIEW]: this.unregisterEditorView.bind(this),
            [WORKSPACE_INTENTS.SET_ACTIVE_VIEW]: this.setActiveView.bind(this)
        };
    }

    getAcceptMessageMap() {
        return this.acceptMessageMap;
    }

    openTab(event) {
        return this.openContext(event);
    }

    openContext(event) {
        let data = this.resolveMessageData(event);
        let projectData = data.projectData && typeof data.projectData === 'object'
            ? data.projectData
            : {};
        let title = typeof data.title === 'string' ? data.title : null;
        let icon = Object.prototype.hasOwnProperty.call(data, 'icon') ? data.icon : null;
        let tooltip = typeof data.tooltip === 'string' ? data.tooltip : null;
        let editorType = this.resolveOpenEditorType(data);
        return this.tabbedPane.openWorkspaceContext({
            projectData: projectData,
            title: title,
            sessionTitle: typeof data.sessionTitle === 'string' ? data.sessionTitle : null,
            sessionId: this.resolveNullable(data.sessionId),
            documentType: this.resolveNullable(data.documentType),
            resourceRef: this.resolveNullable(data.resourceRef),
            documentData: data.documentData && typeof data.documentData === 'object' ? data.documentData : null,
            sessionMeta: data.sessionMeta && typeof data.sessionMeta === 'object' ? data.sessionMeta : null,
            lifecycleState: typeof data.lifecycleState === 'string' ? data.lifecycleState : null,
            version: Number.isInteger(data.version) ? data.version : null,
            readOnly: data.readOnly === true,
            dirty: data.dirty === true,
            icon: icon,
            tooltip: tooltip,
            editorType: editorType
        });
    }

    selectContext(event) {
        let data = this.resolveMessageData(event);
        let contextId = this.resolveContextId(data);
        if (contextId == null) {
            return false;
        }
        return this.tabbedPane.selectWorkspaceContext(contextId);
    }

    closeContext(event) {
        let data = this.resolveMessageData(event);
        let contextId = this.resolveContextId(data);
        if (contextId == null) {
            return null;
        }
        return this.tabbedPane.closeWorkspaceContext(contextId);
    }

    closeActiveContext() {
        return this.tabbedPane.closeActiveWorkspaceContext();
    }

    registerEditorView(event) {
        let data = this.resolveMessageData(event);
        let view = this.resolveEditorViewInput(data);
        return this.tabbedPane.registerEditorView(view);
    }

    unregisterEditorView(event) {
        let data = this.resolveMessageData(event);
        let view = this.resolveEditorViewInput(data);
        let viewId = this.resolveViewId(view);
        if (viewId == null) {
            return false;
        }
        return this.tabbedPane.unregisterEditorView(viewId);
    }

    setActiveView(event) {
        let data = this.resolveMessageData(event);
        let contextId = this.resolveContextId(data);
        let viewId = this.resolveViewId(data);
        if (contextId == null || viewId == null) {
            return false;
        }
        return this.tabbedPane.setActiveWorkspaceView(contextId, viewId);
    }

    resolveMessageData(event) {
        if (!event || typeof event !== 'object') {
            return {};
        }
        if (event.meta && typeof event.meta === 'object') {
            return event.meta;
        }
        if (event.payload && typeof event.payload === 'object') {
            return event.payload;
        }
        return event;
    }

    resolveEditorViewInput(data) {
        if (!data || typeof data !== 'object') {
            return null;
        }
        if (data.view && typeof data.view === 'object') {
            return data.view;
        }
        return data;
    }

    resolveContextId(data) {
        if (!data || typeof data !== 'object') {
            return null;
        }
        if (typeof data.contextId === 'string' && data.contextId.length > 0) {
            return data.contextId;
        }
        if (typeof data.id === 'string' && data.id.length > 0) {
            return data.id;
        }
        if (typeof data.tabId === 'string' && data.tabId.length > 0) {
            return data.tabId;
        }
        return null;
    }

    resolveViewId(data) {
        if (!data || typeof data !== 'object') {
            return null;
        }
        if (typeof data.viewId === 'string' && data.viewId.length > 0) {
            return data.viewId;
        }
        if (typeof data.activeViewId === 'string' && data.activeViewId.length > 0) {
            return data.activeViewId;
        }
        if (typeof data.type === 'string' && data.type.length > 0) {
            return data.type;
        }
        return null;
    }

    resolveOpenEditorType(data) {
        if (!data || typeof data !== 'object') {
            return null;
        }
        if (typeof data.editorType === 'string' && data.editorType.length > 0) {
            return data.editorType;
        }
        if (typeof data.activeViewId === 'string' && data.activeViewId.length > 0) {
            return data.activeViewId;
        }
        if (typeof data.viewId === 'string' && data.viewId.length > 0) {
            return data.viewId;
        }
        return null;
    }

    resolveNullable(value) {
        if (typeof value === 'undefined') {
            return null;
        }
        return value;
    }
}
