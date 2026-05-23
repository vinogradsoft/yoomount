import {
    SET_PLUGIN_ACCEPTING_MESSAGES,
    SET_PLUGIN_SUBSCRIPTIONS_ENABLED
} from "../bus/PluginRuntimeMessageNames";
import {traceLifecycleLocal} from "../bus/BusTrace";
import {createRuntimeJobMessage} from "../bus/RuntimeMessageNames";
import {createPluginRuntimeTarget} from "../bus/PluginRuntimeTarget";
import {
    createVisualRuntimeProfileDescriptor,
    evaluateVisualRuntimeProfile
} from "../bus/VisualRuntimeProfile";

export default class ComponentRuntimePolicySupport {

    constructor(component, {
        markerBase = "COMPONENT_RUNTIME",
        includeSubscribe = false,
        inContainer = true,
        runtimeParticipant = null
    } = {}) {
        this.component = component;
        this.markerBase = markerBase;
        this.includeSubscribe = includeSubscribe === true;
        this.inContainer = inContainer !== false;
        this.runtimeParticipant = runtimeParticipant != null ? runtimeParticipant : component;
        this.stateAccept = false;
        this.stateSubscribe = false;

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
        return this.resolveLifecycleState(visible, inserted).accept;
    }

    resolveSubscribeState(component, visible, inserted) {
        if (!this.includeSubscribe) {
            return false;
        }

        return this.resolveLifecycleState(visible, inserted).subscribe;
    }

    resolveLifecycleState(visible, inserted) {
        let runtimeParticipant = this.runtimeParticipant;
        let profileDescriptor = createVisualRuntimeProfileDescriptor(null, {
            runtimeProfile: runtimeParticipant != null && typeof runtimeParticipant.getRuntimeProfile === "function"
                ? runtimeParticipant.getRuntimeProfile()
                : null,
            configuredProfile: runtimeParticipant != null && typeof runtimeParticipant.getDefaultRuntimeProfile === "function"
                ? runtimeParticipant.getDefaultRuntimeProfile()
                : null
        });
        return {
            ...evaluateVisualRuntimeProfile(profileDescriptor.profile, {
                visible: visible,
                inserted: inserted
            }),
            profile: profileDescriptor.profile
        };
    }

    pushAcceptState(component, state) {
        let runtimeParticipant = this.runtimeParticipant;
        if (runtimeParticipant == null || this.getRuntimeAcceptState() === state) {
            return false;
        }

        this.setRuntimeAcceptState(state);
        return this.sendBehaviorJob(runtimeParticipant, SET_PLUGIN_ACCEPTING_MESSAGES, state);
    }

    pushSubscribeState(component, state) {
        if (!this.includeSubscribe) {
            return false;
        }

        let runtimeParticipant = this.runtimeParticipant;
        if (runtimeParticipant == null || this.getRuntimeSubscribeState() === state) {
            return false;
        }

        this.setRuntimeSubscribeState(state);
        return this.sendBehaviorJob(runtimeParticipant, SET_PLUGIN_SUBSCRIPTIONS_ENABLED, state);
    }

    getRuntimeAcceptState() {
        let runtimeParticipant = this.runtimeParticipant;
        if (runtimeParticipant != null && typeof runtimeParticipant.getStateAccept === "function") {
            return runtimeParticipant.getStateAccept();
        }
        return this.stateAccept;
    }

    setRuntimeAcceptState(state) {
        let runtimeParticipant = this.runtimeParticipant;
        if (runtimeParticipant != null && typeof runtimeParticipant.setStateAccept === "function") {
            return runtimeParticipant.setStateAccept(state);
        }
        this.stateAccept = state === true;
        return this.stateAccept;
    }

    getRuntimeSubscribeState() {
        let runtimeParticipant = this.runtimeParticipant;
        if (runtimeParticipant != null && typeof runtimeParticipant.getStateSubscribe === "function") {
            return runtimeParticipant.getStateSubscribe();
        }
        return this.stateSubscribe;
    }

    setRuntimeSubscribeState(state) {
        let runtimeParticipant = this.runtimeParticipant;
        if (runtimeParticipant != null && typeof runtimeParticipant.setStateSubscribe === "function") {
            return runtimeParticipant.setStateSubscribe(state);
        }
        this.stateSubscribe = state === true;
        return this.stateSubscribe;
    }

    sendBehaviorJob(runtimeParticipant, messageName, state) {
        let sender = runtimeParticipant.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return false;
        }

        let componentName = typeof runtimeParticipant.getName === "function"
            ? runtimeParticipant.getName()
            : null;
        if (typeof componentName !== "string" || componentName.length < 1) {
            return false;
        }

        let target = createPluginRuntimeTarget(runtimeParticipant);
        if (target == null) {
            return false;
        }

        sender.sendMessage(createRuntimeJobMessage(messageName, {
            state: state,
            target: target
        }, {
            priority: 1
        }));

        return true;
    }

    traceLifecycle(markerSuffix, component, visible, inserted, accept, subscribe) {
        let runtimeParticipant = this.runtimeParticipant;
        let lifecycle = this.resolveLifecycleState(visible, inserted);
        traceLifecycleLocal(this.markerBase + "_" + markerSuffix, {
            componentId: typeof component.getId === "function" ? component.getId() : undefined,
            pluginName: runtimeParticipant != null && typeof runtimeParticipant.getName === "function"
                ? runtimeParticipant.getName()
                : undefined,
            visible: visible,
            inserted: inserted,
            inContainer: this.inContainer,
            accept: accept,
            subscribe: this.includeSubscribe ? subscribe : undefined,
            runtimeProfile: lifecycle.profile,
            stateAccept: runtimeParticipant != null ? this.getRuntimeAcceptState() : undefined,
            stateSubscribe: runtimeParticipant != null ? this.getRuntimeSubscribeState() : undefined
        });
    }

}
