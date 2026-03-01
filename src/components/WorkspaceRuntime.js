export default class WorkspaceRuntime {

    constructor() {
        this.contextOrder = [];
        this.contextMap = new Map();
        this.activeContextId = null;
    }

    openContext(input = {}) {
        let contextId = this.resolveContextId(input);
        let context = this.createContext(contextId, input);

        if (this.contextMap.has(contextId)) {
            let prev = this.contextMap.get(contextId);
            this.contextMap.set(contextId, Object.assign({}, prev, context));
        } else {
            this.contextMap.set(contextId, context);
            this.contextOrder.push(contextId);
        }

        if (input.activate !== false) {
            this.activeContextId = contextId;
        }

        return contextId;
    }

    closeContext(contextId) {
        if (!this.contextMap.has(contextId)) {
            return false;
        }

        let removedIndex = this.contextOrder.indexOf(contextId);
        this.contextMap.delete(contextId);
        if (removedIndex !== -1) {
            this.contextOrder.splice(removedIndex, 1);
        }

        if (this.activeContextId === contextId) {
            if (this.contextOrder.length === 0) {
                this.activeContextId = null;
            } else {
                let nextIndex = removedIndex;
                if (nextIndex >= this.contextOrder.length) {
                    nextIndex = this.contextOrder.length - 1;
                }
                this.activeContextId = this.contextOrder[nextIndex];
            }
        }

        return true;
    }

    moveContextBefore(contextId, targetContextId) {
        if (!this.contextMap.has(contextId) || !this.contextMap.has(targetContextId)) {
            return false;
        }

        if (contextId === targetContextId) {
            return false;
        }

        let sourceIndex = this.contextOrder.indexOf(contextId);
        let targetIndex = this.contextOrder.indexOf(targetContextId);
        if (sourceIndex === -1 || targetIndex === -1) {
            return false;
        }

        this.contextOrder.splice(sourceIndex, 1);
        let nextTargetIndex = this.contextOrder.indexOf(targetContextId);
        this.contextOrder.splice(nextTargetIndex, 0, contextId);
        return true;
    }

    selectContext(contextId) {
        if (!this.contextMap.has(contextId)) {
            return false;
        }
        this.activeContextId = contextId;
        return true;
    }

    clearActiveContext() {
        if (this.activeContextId === null) {
            return false;
        }
        this.activeContextId = null;
        return true;
    }

    setContextDisabled(contextId, disabled) {
        let context = this.contextMap.get(contextId);
        if (typeof context === "undefined") {
            return false;
        }
        context.disabled = !!disabled;
        return true;
    }

    setActiveView(contextId, viewId) {
        let context = this.contextMap.get(contextId);
        if (typeof context === "undefined") {
            return false;
        }
        context.activeViewId = viewId;
        return true;
    }

    getActiveContextId() {
        return this.activeContextId;
    }

    getContext(contextId) {
        let context = this.contextMap.get(contextId);
        if (typeof context === "undefined") {
            return null;
        }
        return context;
    }

    getContexts() {
        let contexts = [];
        for (let i = 0; i < this.contextOrder.length; i++) {
            let contextId = this.contextOrder[i];
            let context = this.contextMap.get(contextId);
            if (typeof context !== "undefined") {
                contexts.push(context);
            }
        }
        return contexts;
    }

    toTabDescriptors() {
        let contexts = this.getContexts();
        let descriptors = [];
        for (let i = 0; i < contexts.length; i++) {
            let context = contexts[i];
            descriptors.push({
                contextId: context.id,
                label: context.label,
                icon: context.icon,
                tooltip: context.tooltip,
                disabled: !!context.disabled,
                active: context.id === this.activeContextId,
                closable: true
            });
        }
        return descriptors;
    }

    createContext(contextId, input) {
        return {
            id: contextId,
            label: this.resolveText(input.label),
            icon: this.resolveNullable(input.icon),
            tooltip: this.resolveNullable(input.tooltip),
            resourceRef: this.resolveNullable(input.resourceRef),
            projectData: this.resolveNullable(input.projectData),
            stateRef: this.resolveNullable(input.stateRef),
            documentSessionId: this.resolveNullable(input.documentSessionId),
            documentType: this.resolveNullable(input.documentType),
            activeViewId: this.resolveNullable(input.activeViewId),
            disabled: !!input.disabled,
            dirty: !!input.dirty
        };
    }

    resolveContextId(input) {
        if (typeof input.id === "string" && input.id.length > 0) {
            return input.id;
        }
        return "ctx-" + Date.now().toString(36) + "-" + Math.random().toString(36).substring(2, 8);
    }

    resolveText(value) {
        if (typeof value === "string") {
            return value;
        }
        return "";
    }

    resolveNullable(value) {
        if (typeof value === "undefined") {
            return null;
        }
        return value;
    }
}
