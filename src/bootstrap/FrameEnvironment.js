import ComponentFactory from "./ComponentFactory";

export default class FrameEnvironment {

    constructor(componentFactory = new ComponentFactory()) {
        this.componentFactory = componentFactory;
        this.definition = {};
        this.creationListeners = new Map();
    }

    getDefinition() {
        return this.definition;
    }

    setDefinition(definition) {
        this.definition = definition != null && typeof definition === "object"
            ? definition
            : {};
    }

    createComponent(componentName) {
        return this.componentFactory.create(componentName);
    }

    addCreationListener(listener) {
        this.creationListeners.set(listener, listener);
    }

    removeCreationListener(listener) {
        this.creationListeners.delete(listener);
    }

    notifyBuildStarted(event) {
        for (let listener of this.creationListeners.values()) {
            if (listener != null && typeof listener.start === "function") {
                listener.start(event);
            }
        }
    }

    notifyComponentCreated(event) {
        for (let listener of this.creationListeners.values()) {
            if (listener != null && typeof listener.componentCreated === "function") {
                listener.componentCreated(event);
            }
        }
    }

    notifyBuildCompleted(event) {
        for (let listener of this.creationListeners.values()) {
            if (listener != null && typeof listener.complete === "function") {
                listener.complete(event);
            }
        }
    }
}
