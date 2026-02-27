import {WORKSPACE_INTENTS} from "./WorkspaceIntentNames";

export default class TabbedPaneWorkspaceBridge {

    constructor(tabbedPane) {
        this.tabbedPane = tabbedPane;
        this.acceptMessageMap = {
            [WORKSPACE_INTENTS.OPEN_CONTEXT]: this.openContext.bind(this),
            [WORKSPACE_INTENTS.SELECT_CONTEXT]: this.selectContext.bind(this),
            [WORKSPACE_INTENTS.CLOSE_CONTEXT]: this.closeContext.bind(this),
            [WORKSPACE_INTENTS.CLOSE_ACTIVE_CONTEXT]: this.closeActiveContext.bind(this)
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
        return this.tabbedPane.openWorkspaceContext({
            projectData: projectData,
            title: title,
            icon: icon,
            tooltip: tooltip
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
}
