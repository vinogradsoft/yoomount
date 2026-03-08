import Container from "./Container";
import PluginUI from "./ui/PluginUI";
import PropertyEvent from "./event/PropertyEvent";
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

export default class Plugin extends Container {

    constructor() {
        super();
        this.plugin = null;
        this.visible = false;
        this.sender = null;
        this.stateAccept = false;
        this.stateSubscribe = false;
        this.runtimeHandler = new PluginRuntimeHandler(this);
    }

    setSender(sender) {
        this.sender = sender;
    }

    getSender() {
        return this.sender;
    }

    setStateAccept(state) {
        this.stateAccept = state;
    }

    setStateSubscribe(state) {
        this.stateSubscribe = state;
    }

    getStateAccept() {
        return this.stateAccept;
    }

    getStateSubscribe() {
        return this.stateSubscribe;
    }

    getName() {
        let name = resolvePluginName(this.getPlugin());
        return name != null ? name : "Plugin";
    }

    getType() {
        return "system";
    }

    setPlugin(plugin) {
        let oldValue = this.plugin;
        if (oldValue === plugin) {
            return false;
        }
        this.plugin = plugin;

        if (this.ui == null) {
            this.setUI(PluginUI.createUi(this));
        }

        let evt = new PropertyEvent(this, 'PLUGIN_CHANGED', oldValue, plugin);
        this.contextSupport.getSupport(this).executeEvent(evt);
        return true;
    }

    getPlugin() {
        return this.plugin;
    }

    getTitle() {
        return this.plugin.getTitle();
    }

    setIcon(svg) {
        if (Reflect.has(this.plugin, 'setIcon')) {
            this.plugin.setIcon(svg);
        }
    }

    getIcon() {
        if (!Reflect.has(this.plugin, 'getIcon')) {
            let name = this.plugin.getName();
            return '<div>' + name[0] + '</div>';
        }

        let icon = this.plugin.getIcon();
        if (icon.length > 0) {
            return this.plugin.getIcon();
        }

        let name = this.plugin.getName();
        return '<div>' + name[0] + '</div>';
    }

    notifyPluginChanged(oldPlugin, plugin) {
        let inserted = this.isDocumentInserted();
        let visible = this.isVisible();

        this.tracePluginChanged(oldPlugin, plugin, visible, inserted);

        if (oldPlugin != null) {
            if (inserted) {
                this.invokePluginHook(oldPlugin, "offEventListeners");
            }
            this.invokePluginHook(oldPlugin, "terminate", [this]);

            let accept = this.resolveAcceptBehavior(oldPlugin, visible, inserted, false);
            let subscribe = this.resolveSubscribeBehavior(oldPlugin, visible, inserted, false);
            this.traceLifecycle("PLUGIN_RUNTIME_PLUGIN_DETACHED", oldPlugin, visible, inserted, false, accept, subscribe);
            this.pushAcceptState(oldPlugin, accept);
            this.pushSubscribeState(oldPlugin, subscribe);
        }

        if (plugin != null) {
            this.invokePluginHook(plugin, "init", [this]);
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

    notifyHtmlInserted() {
        let plugin = this.getPlugin();
        if (plugin == null) {
            return;
        }

        this.invokePluginHook(plugin, "onEventListeners");

        let visible = this.isVisible();
        let accept = this.resolveAcceptBehavior(plugin, visible, true, true);
        let subscribe = this.resolveSubscribeBehavior(plugin, visible, true, true);
        this.traceLifecycle("PLUGIN_RUNTIME_HTML_INSERTED", plugin, visible, true, true, accept, subscribe);
        this.pushAcceptState(plugin, accept);
        this.pushSubscribeState(plugin, subscribe);
    }

    notifyHtmlRemoved() {
        let plugin = this.getPlugin();
        if (plugin == null) {
            return;
        }

        this.invokePluginHook(plugin, "offEventListeners");

        let visible = this.isVisible();
        let accept = this.resolveAcceptBehavior(plugin, visible, false, true);
        let subscribe = this.resolveSubscribeBehavior(plugin, visible, false, true);
        this.traceLifecycle("PLUGIN_RUNTIME_HTML_REMOVED", plugin, visible, false, true, accept, subscribe);
        this.pushAcceptState(plugin, accept);
        this.pushSubscribeState(plugin, subscribe);
    }

    notifyComponentVisible(event) {
        let plugin = this.getPlugin();
        if (plugin == null) {
            return;
        }

        this.invokePluginHook(plugin, "componentVisible", [event]);

        let inserted = this.isDocumentInserted();
        let accept = this.resolveAcceptBehavior(plugin, true, inserted, true);
        let subscribe = this.resolveSubscribeBehavior(plugin, true, inserted, true);
        this.traceLifecycle("PLUGIN_RUNTIME_COMPONENT_VISIBLE", plugin, true, inserted, true, accept, subscribe);
        if (!inserted) {
            return;
        }

        this.pushAcceptState(plugin, accept);
        this.pushSubscribeState(plugin, subscribe);
    }

    notifyComponentHidden(event) {
        let plugin = this.getPlugin();
        if (plugin == null) {
            return;
        }

        this.invokePluginHook(plugin, "componentHidden", [event]);

        let inserted = this.isDocumentInserted();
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
        if (this.getStateAccept() === state) {
            return false;
        }

        this.setStateAccept(state);
        return this.sendBehaviorJob(SET_PLUGIN_ACCEPTING_MESSAGES, plugin, state);
    }

    pushSubscribeState(plugin, state) {
        if (this.getStateSubscribe() === state) {
            return false;
        }

        this.setStateSubscribe(state);
        return this.sendBehaviorJob(SET_PLUGIN_SUBSCRIPTIONS_ENABLED, plugin, state);
    }

    sendBehaviorJob(messageName, plugin, state) {
        let sender = this.getSender();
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
            componentId: this.getId(),
            visible: visible,
            inserted: inserted,
            inContainer: inContainer,
            accept: accept,
            subscribe: subscribe,
            stateAccept: this.getStateAccept(),
            stateSubscribe: this.getStateSubscribe()
        });
    }

    tracePluginChanged(oldPlugin, plugin, visible, inserted) {
        traceLifecycleLocal("PLUGIN_RUNTIME_PLUGIN_CHANGED", {
            componentId: this.getId(),
            visible: visible,
            inserted: inserted,
            oldPluginName: resolvePluginName(oldPlugin),
            newPluginName: resolvePluginName(plugin)
        });
    }

}

class PluginRuntimeHandler {

    constructor(component) {
        this.component = component;
        this.component.addPropertyChangeListener(this);
        this.component.addDocumentChangedListener(this);
        this.component.addComponentChangeListener(this);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name !== "PLUGIN_CHANGED") {
            return;
        }

        this.component.notifyPluginChanged(propertyEvent.getOldValue(), propertyEvent.getNewValue());
    }

    insert() {
        this.component.notifyHtmlInserted();
    }

    remove() {
        this.component.notifyHtmlRemoved();
    }

    componentVisible(event) {
        this.component.notifyComponentVisible(event);
    }

    componentHidden(event) {
        this.component.notifyComponentHidden(event);
    }
}
