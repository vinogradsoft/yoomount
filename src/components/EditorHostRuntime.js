export default class EditorHostRuntime {

    constructor(tabbedPane = null) {
        this.tabbedPane = tabbedPane;
        this.manager = null;
        this.viewMap = new Map();
        this.contextMap = new Map();
        this.activeContextId = null;
        this.activeViewId = null;
    }

    setTabbedPane(tabbedPane) {
        this.tabbedPane = tabbedPane;
    }

    setManager(manager) {
        this.manager = manager;
        this.syncActiveView();
    }

    getManager() {
        return this.manager;
    }

    registerView(view) {
        let normalized = this.normalizeView(view);
        if (normalized == null) {
            return false;
        }
        this.viewMap.set(normalized.viewId, normalized);
        this.syncActiveView();
        return true;
    }

    unregisterView(viewId) {
        if (!this.viewMap.has(viewId)) {
            return false;
        }
        this.viewMap.delete(viewId);
        if (this.activeViewId === viewId) {
            this.activeViewId = null;
            this.syncActiveView();
        }
        return true;
    }

    hasView(viewId) {
        return this.viewMap.has(viewId);
    }

    getView(viewId) {
        return this.viewMap.get(viewId) || null;
    }

    getViews() {
        return Array.from(this.viewMap.values());
    }

    attachContext(context) {
        let normalized = this.normalizeContext(context);
        if (normalized == null) {
            return false;
        }
        this.contextMap.set(normalized.id, normalized);
        return true;
    }

    detachContext(contextId) {
        if (!this.contextMap.has(contextId)) {
            return false;
        }
        this.contextMap.delete(contextId);
        if (this.activeContextId === contextId) {
            this.activeContextId = null;
            this.activeViewId = null;
            this.syncActiveView();
        }
        return true;
    }

    activate(context) {
        let normalized = this.normalizeContext(context);
        if (normalized == null) {
            return false;
        }
        this.contextMap.set(normalized.id, normalized);
        this.activeContextId = normalized.id;
        this.activeViewId = this.resolveActiveViewId(normalized);
        this.syncActiveView();
        return true;
    }

    deactivate(contextId) {
        if (this.activeContextId !== contextId) {
            return false;
        }
        this.activeContextId = null;
        this.activeViewId = null;
        this.syncActiveView();
        return true;
    }

    setActiveView(contextId, viewId) {
        let context = this.contextMap.get(contextId);
        if (context == null) {
            return false;
        }
        context.activeViewId = this.normalizeNullableString(viewId);
        if (this.activeContextId === contextId) {
            this.activeViewId = this.resolveActiveViewId(context);
            this.syncActiveView();
        }
        return true;
    }

    getActiveContextId() {
        return this.activeContextId;
    }

    getActiveViewId() {
        return this.activeViewId;
    }

    getContext(contextId) {
        return this.contextMap.get(contextId) || null;
    }

    getContexts() {
        return Array.from(this.contextMap.values());
    }

    syncActiveView() {
        if (!this.manager || typeof this.manager.switchEditor !== 'function') {
            return false;
        }
        if (this.activeViewId == null) {
            return false;
        }
        if (!this.viewMap.has(this.activeViewId)) {
            return false;
        }
        this.manager.switchEditor(this.activeViewId);
        return true;
    }

    resolveActiveViewId(context) {
        let viewId = this.normalizeNullableString(context.activeViewId);
        if (viewId == null) {
            return null;
        }
        if (!this.viewMap.has(viewId)) {
            return viewId;
        }
        return viewId;
    }

    normalizeView(view) {
        if (!view || typeof view !== 'object') {
            return null;
        }
        if (typeof view.viewId !== 'string' || view.viewId.length === 0) {
            return null;
        }
        return {
            viewId: view.viewId,
            type: this.normalizeText(view.type),
            providerName: this.normalizeText(view.providerName),
            capabilities: Array.isArray(view.capabilities) ? view.capabilities.slice() : []
        };
    }

    normalizeContext(context) {
        if (!context || typeof context !== 'object') {
            return null;
        }
        if (typeof context.id !== 'string' || context.id.length === 0) {
            return null;
        }
        return {
            id: context.id,
            label: this.normalizeText(context.label),
            icon: this.normalizeNullable(context.icon),
            tooltip: this.normalizeNullable(context.tooltip),
            resourceRef: this.normalizeNullable(context.resourceRef),
            projectData: this.normalizeNullable(context.projectData),
            stateRef: this.normalizeNullable(context.stateRef),
            documentSessionId: this.normalizeNullableString(context.documentSessionId),
            documentType: this.normalizeNullable(context.documentType),
            activeViewId: this.normalizeNullableString(context.activeViewId),
            disabled: !!context.disabled,
            dirty: !!context.dirty
        };
    }

    normalizeText(value) {
        if (typeof value === 'string') {
            return value;
        }
        return '';
    }

    normalizeNullableString(value) {
        if (typeof value === 'string' && value.length > 0) {
            return value;
        }
        return null;
    }

    normalizeNullable(value) {
        if (typeof value === 'undefined') {
            return null;
        }
        return value;
    }
}
