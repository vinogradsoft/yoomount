import {
    SET_PLUGIN_ACCEPTING_MESSAGES,
    SET_PLUGIN_SUBSCRIPTIONS_ENABLED
} from "../bus/PluginRuntimeMessageNames";
import {traceLifecycleLocal} from "../bus/BusTrace";

export default class ComponentRuntimePolicySupport {

    constructor(component, {
        markerBase = "COMPONENT_RUNTIME",
        includeSubscribe = false,
        inContainer = true
    } = {}) {
        this.component = component;
        this.markerBase = markerBase;
        this.includeSubscribe = includeSubscribe === true;
        this.inContainer = inContainer !== false;

        component.addComponentChangeListener(this);
        component.addDocumentChangedListener(this);
    }

    componentVisible(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let accept = this.resolveAcceptState(component, true, inserted);
        let subscribe = this.resolveSubscribeState(component, true, inserted);

        this.traceLifecycle("COMPONENT_VISIBLE", component, true, inserted, accept, subscribe);
        if (!inserted) {
            return;
        }

        this.pushAcceptState(component, accept);
        this.pushSubscribeState(component, subscribe);
    }

    componentHidden(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let accept = this.resolveAcceptState(component, false, inserted);
        let subscribe = this.resolveSubscribeState(component, false, inserted);

        this.traceLifecycle("COMPONENT_HIDDEN", component, false, inserted, accept, subscribe);
        if (!inserted) {
            return;
        }

        this.pushAcceptState(component, accept);
        this.pushSubscribeState(component, subscribe);
    }

    insert(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.resolveAcceptState(component, visible, true);
        let subscribe = this.resolveSubscribeState(component, visible, true);

        this.traceLifecycle("HTML_INSERTED", component, visible, true, accept, subscribe);
        this.pushAcceptState(component, accept);
        this.pushSubscribeState(component, subscribe);
    }

    remove(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.resolveAcceptState(component, visible, false);
        let subscribe = this.resolveSubscribeState(component, visible, false);

        this.traceLifecycle("HTML_REMOVED", component, visible, false, accept, subscribe);
        this.pushAcceptState(component, accept);
        this.pushSubscribeState(component, subscribe);
    }

    resolveAcceptState(component, visible, inserted) {
        if (!inserted) {
            return false;
        }
        return visible;
    }

    resolveSubscribeState(component, visible, inserted) {
        if (!this.includeSubscribe) {
            return false;
        }
        if (!inserted) {
            return false;
        }
        return visible;
    }

    pushAcceptState(component, state) {
        if (component.getStateAccept() === state) {
            return false;
        }

        component.setStateAccept(state);
        return this.sendBehaviorJob(component, SET_PLUGIN_ACCEPTING_MESSAGES, state);
    }

    pushSubscribeState(component, state) {
        if (!this.includeSubscribe) {
            return false;
        }

        if (component.getStateSubscribe() === state) {
            return false;
        }

        component.setStateSubscribe(state);
        return this.sendBehaviorJob(component, SET_PLUGIN_SUBSCRIPTIONS_ENABLED, state);
    }

    sendBehaviorJob(component, messageName, state) {
        let sender = component.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return false;
        }

        let componentName = typeof component.getName === "function"
            ? component.getName()
            : null;
        if (typeof componentName !== "string" || componentName.length < 1) {
            return false;
        }

        sender.sendMessage({
            head: "job",
            body: {
                name: messageName,
                meta: {
                    state: state,
                    name: componentName
                },
                priority: 1
            }
        });

        return true;
    }

    traceLifecycle(markerSuffix, component, visible, inserted, accept, subscribe) {
        traceLifecycleLocal(this.markerBase + "_" + markerSuffix, {
            componentId: typeof component.getId === "function" ? component.getId() : undefined,
            pluginName: typeof component.getName === "function" ? component.getName() : undefined,
            visible: visible,
            inserted: inserted,
            inContainer: this.inContainer,
            accept: accept,
            subscribe: this.includeSubscribe ? subscribe : undefined,
            stateAccept: typeof component.getStateAccept === "function" ? component.getStateAccept() : undefined,
            stateSubscribe: typeof component.getStateSubscribe === "function" ? component.getStateSubscribe() : undefined
        });
    }

}
