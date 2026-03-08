export default class MenuMutationAssistant {

    constructor() {
        this.executionParams = null;
        this.path = [];
        this.listeners = new Map();
        this.strategy = null;
    }

    nextMenuItem() {
        if (this.path.length === 0) {
            return null;
        }
        return this.path.splice(0, 1)[0];
    }

    peekMenuItem() {
        if (this.path.length === 0) {
            return null;
        }
        return this.path[0];
    }

    getExecutionParams() {
        return this.executionParams;
    }

    setExecutionParams(executionParams) {
        let path = executionParams != null && typeof executionParams.path === "string"
            ? executionParams.path
            : "";
        this.path = path.length > 0 ? path.split("/") : [];
        this.executionParams = executionParams;
    }

    size() {
        return this.path.length;
    }

    apply(component) {
        if (this.strategy == null) {
            throw new Error("MenuMutationAssistant strategy is not set");
        }
        this.strategy.apply(component, this);
    }

    external(component) {
        this.apply(component);
    }

    setStrategy(strategy) {
        this.strategy = strategy;
    }

    getStrategy() {
        return this.strategy;
    }

    addListener(listener) {
        this.listeners.set(listener, listener);
    }

    removeListener(listener) {
        this.listeners.delete(listener);
    }

    fireUpdate(event) {
        for (let listener of this.listeners.values()) {
            if (listener != null && typeof listener.menuItemUpdated === "function") {
                listener.menuItemUpdated(event);
            }
        }
    }

    fireCreate(event) {
        for (let listener of this.listeners.values()) {
            if (listener != null && typeof listener.menuItemCreated === "function") {
                listener.menuItemCreated(event);
            }
        }
    }

    fireRemove(event) {
        for (let listener of this.listeners.values()) {
            if (listener != null && typeof listener.menuItemRemoved === "function") {
                listener.menuItemRemoved(event);
            }
        }
    }
}
