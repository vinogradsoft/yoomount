import ComponentFactory from "./ComponentFactory";
import {normalizeComponentTreeDefinition} from "./ComponentNodeConfig";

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
        this.definition = normalizeComponentTreeDefinition(definition, "definition");
    }

    withDefinition(definition, callback) {
        let previousDefinition = this.definition;
        this.setDefinition(definition);
        try {
            return typeof callback === "function"
                ? callback()
                : undefined;
        } finally {
            this.definition = previousDefinition;
        }
    }

    createComponent(componentName) {
        let component = this.componentFactory.create(componentName);
        if (component != null && typeof component.setComponentConfigName === "function") {
            component.setComponentConfigName(componentName);
        }
        return component;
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
