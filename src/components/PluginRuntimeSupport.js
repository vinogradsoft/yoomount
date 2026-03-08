import {
    SET_PLUGIN_ACCEPTING_MESSAGES,
    SET_PLUGIN_SUBSCRIPTIONS_ENABLED
} from "../bus/PluginRuntimeMessageNames";
import {traceLifecycleLocal} from "../bus/BusTrace";

function resolvePluginName(plugin) {
    if (plugin == null || typeof plugin !== "object") {
        return null;
    }

    if (typeof plugin.getName === "function") {
        let name = plugin.getName();
        return typeof name === "string" && name.length > 0 ? name : null;
    }

    return typeof plugin.name === "string" && plugin.name.length > 0 ? plugin.name : null;
}

export {resolvePluginName};

export default class PluginRuntimeSupport {

    constructor(component) {
        this.component = component;
        this.handler = new PluginRuntimeHandler(this);
        component.addPropertyChangeListener(this.handler);
        component.addDocumentChangedListener(this.handler);
        component.addComponentChangeListener(this.handler);
    }

    handlePluginChanged(oldPlugin, plugin) {
        let component = this.component;
        let inserted = component.isDocumentInserted();
        let visible = component.isVisible();

        this.tracePluginChanged(oldPlugin, plugin, visible, inserted);

        if (oldPlugin != null) {
            if (inserted) {
                this.invokePluginHook(oldPlugin, "offEventListeners");
            }
            this.invokePluginHook(oldPlugin, "terminate", [component]);

            let accept = this.resolveAcceptBehavior(oldPlugin, visible, inserted, false);
            let subscribe = this.resolveSubscribeBehavior(oldPlugin, visible, inserted, false);
            this.traceLifecycle("PLUGIN_RUNTIME_PLUGIN_DETACHED", oldPlugin, visible, inserted, false, accept, subscribe);
            this.pushAcceptState(oldPlugin, accept);
            this.pushSubscribeState(oldPlugin, subscribe);
        }

        if (plugin != null) {
            this.invokePluginHook(plugin, "init", [component]);
            if (inserted) {
                this.invokePluginHook(plugin, "onEventListeners");
            }

            let accept = this.resolveAcceptBehavior(plugin, visible, inserted, true);
            let subscribe = this.resolveSubscribeBehavior(plugin, visible, inserted, true);
            this.traceLifecycle("PLUGIN_RUNTIME_PLUGIN_ATTACHED", plugin, visible, inserted, true, accept, subscribe);
            this.pushAcceptState(plugin, accept);
            this.pushSubscribeState(plugin, subscribe);
        }
    }

    handleHtmlInserted() {
        let plugin = this.component.getPlugin();
        if (plugin == null) {
            return;
        }

        this.invokePluginHook(plugin, "onEventListeners");

        let visible = this.component.isVisible();
        let accept = this.resolveAcceptBehavior(plugin, visible, true, true);
        let subscribe = this.resolveSubscribeBehavior(plugin, visible, true, true);
        this.traceLifecycle("PLUGIN_RUNTIME_HTML_INSERTED", plugin, visible, true, true, accept, subscribe);
        this.pushAcceptState(plugin, accept);
        this.pushSubscribeState(plugin, subscribe);
    }

    handleHtmlRemoved() {
        let plugin = this.component.getPlugin();
        if (plugin == null) {
            return;
        }

        this.invokePluginHook(plugin, "offEventListeners");

        let visible = this.component.isVisible();
        let accept = this.resolveAcceptBehavior(plugin, visible, false, true);
        let subscribe = this.resolveSubscribeBehavior(plugin, visible, false, true);
        this.traceLifecycle("PLUGIN_RUNTIME_HTML_REMOVED", plugin, visible, false, true, accept, subscribe);
        this.pushAcceptState(plugin, accept);
        this.pushSubscribeState(plugin, subscribe);
    }

    handleComponentVisible(event) {
        let plugin = this.component.getPlugin();
        if (plugin == null) {
            return;
        }

        this.invokePluginHook(plugin, "componentVisible", [event]);

        let inserted = this.component.isDocumentInserted();
        let accept = this.resolveAcceptBehavior(plugin, true, inserted, true);
        let subscribe = this.resolveSubscribeBehavior(plugin, true, inserted, true);
        this.traceLifecycle("PLUGIN_RUNTIME_COMPONENT_VISIBLE", plugin, true, inserted, true, accept, subscribe);
        if (!inserted) {
            return;
        }

        this.pushAcceptState(plugin, accept);
        this.pushSubscribeState(plugin, subscribe);
    }

    handleComponentHidden(event) {
        let plugin = this.component.getPlugin();
        if (plugin == null) {
            return;
        }

        this.invokePluginHook(plugin, "componentHidden", [event]);

        let inserted = this.component.isDocumentInserted();
        let accept = this.resolveAcceptBehavior(plugin, false, inserted, true);
        let subscribe = this.resolveSubscribeBehavior(plugin, false, inserted, true);
        this.traceLifecycle("PLUGIN_RUNTIME_COMPONENT_HIDDEN", plugin, false, inserted, true, accept, subscribe);
        if (!inserted) {
            return;
        }

        this.pushAcceptState(plugin, accept);
        this.pushSubscribeState(plugin, subscribe);
    }

    invokePluginHook(plugin, hookName, args = []) {
        if (plugin == null || typeof plugin !== "object") {
            return false;
        }
        if (typeof plugin[hookName] !== "function") {
            return false;
        }

        plugin[hookName](...args);
        return true;
    }

    resolveAcceptBehavior(plugin, visible, inserted, inContainer) {
        if (plugin != null && typeof plugin.getAcceptBehavior === "function") {
            return plugin.getAcceptBehavior(visible, inserted, inContainer);
        }

        if (!inserted) {
            return false;
        }
        return visible;
    }

    resolveSubscribeBehavior(plugin, visible, inserted, inContainer) {
        if (plugin != null && typeof plugin.getSubscribeBehavior === "function") {
            return plugin.getSubscribeBehavior(visible, inserted, inContainer);
        }

        if (!inserted) {
            return false;
        }
        return visible;
    }

    pushAcceptState(plugin, state) {
        if (this.component.getStateAccept() === state) {
            return false;
        }

        this.component.setStateAccept(state);
        return this.sendBehaviorJob(SET_PLUGIN_ACCEPTING_MESSAGES, plugin, state);
    }

    pushSubscribeState(plugin, state) {
        if (this.component.getStateSubscribe() === state) {
            return false;
        }

        this.component.setStateSubscribe(state);
        return this.sendBehaviorJob(SET_PLUGIN_SUBSCRIPTIONS_ENABLED, plugin, state);
    }

    sendBehaviorJob(messageName, plugin, state) {
        let sender = this.component.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return false;
        }

        let pluginName = resolvePluginName(plugin);
        if (pluginName == null) {
            return false;
        }

        sender.sendMessage({
            head: "job",
            body: {
                name: messageName,
                meta: {
                    state: state,
                    name: pluginName
                },
                priority: 1
            }
        });

        return true;
    }

    traceLifecycle(markerName, plugin, visible, inserted, inContainer, accept, subscribe) {
        traceLifecycleLocal(markerName, {
            pluginName: resolvePluginName(plugin),
            componentId: this.component.getId(),
            visible: visible,
            inserted: inserted,
            inContainer: inContainer,
            accept: accept,
            subscribe: subscribe,
            stateAccept: this.component.getStateAccept(),
            stateSubscribe: this.component.getStateSubscribe()
        });
    }

    tracePluginChanged(oldPlugin, plugin, visible, inserted) {
        traceLifecycleLocal("PLUGIN_RUNTIME_PLUGIN_CHANGED", {
            componentId: this.component.getId(),
            visible: visible,
            inserted: inserted,
            oldPluginName: resolvePluginName(oldPlugin),
            newPluginName: resolvePluginName(plugin)
        });
    }

}

class PluginRuntimeHandler {

    constructor(runtimeSupport) {
        this.runtimeSupport = runtimeSupport;
    }

    firePropertyChange(propertyEvent) {
        if (propertyEvent.getPropertyName() !== "PLUGIN_CHANGED") {
            return;
        }

        this.runtimeSupport.handlePluginChanged(propertyEvent.getOldValue(), propertyEvent.getNewValue());
    }

    insert() {
        this.runtimeSupport.handleHtmlInserted();
    }

    remove() {
        this.runtimeSupport.handleHtmlRemoved();
    }

    componentVisible(event) {
        this.runtimeSupport.handleComponentVisible(event);
    }

    componentHidden(event) {
        this.runtimeSupport.handleComponentHidden(event);
    }

}
