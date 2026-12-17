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
        this.stateAccept = false;
        this.stateSubscribe = false;
        this.acceptPlugin = null;
        this.subscribePlugin = null;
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
            let hostContext = this.resolveHostContext(oldPlugin);
            if (inserted) {
                this.invokePluginHook(oldPlugin, "offEventListeners", [component, hostContext]);
            }
            this.invokePluginHook(oldPlugin, "terminate", [component, hostContext]);

            let lifecycle = this.resolveLifecycleState(oldPlugin, {
                visible: false,
                inserted: false
            });
            this.traceLifecycle("PLUGIN_RUNTIME_PLUGIN_DETACHED", oldPlugin, visible, inserted, false, lifecycle);
            this.pushAcceptState(oldPlugin, lifecycle.accept);
            this.pushSubscribeState(oldPlugin, lifecycle.subscribe);
        }

        if (plugin != null) {
            let hostContext = this.resolveHostContext(plugin);
            this.invokePluginHook(plugin, "init", [component, hostContext]);
            if (inserted) {
                this.invokePluginHook(plugin, "onEventListeners", [component, hostContext]);
            }

            let lifecycle = this.resolveLifecycleState(plugin, {
                visible: visible,
                inserted: inserted
            });
            this.traceLifecycle("PLUGIN_RUNTIME_PLUGIN_ATTACHED", plugin, visible, inserted, true, lifecycle);
            this.pushAcceptState(plugin, lifecycle.accept);
            this.pushSubscribeState(plugin, lifecycle.subscribe);
        }
    }

    handleHtmlInserted() {
        let plugin = this.component.getPlugin();
        if (plugin == null) {
            return;
        }

        this.invokePluginHook(plugin, "onEventListeners", [this.component, this.resolveHostContext(plugin)]);

        let visible = this.component.isVisible();
        let lifecycle = this.resolveLifecycleState(plugin, {
            visible: visible,
            inserted: true
        });
        this.traceLifecycle("PLUGIN_RUNTIME_HTML_INSERTED", plugin, visible, true, true, lifecycle);
        this.pushAcceptState(plugin, lifecycle.accept);
        this.pushSubscribeState(plugin, lifecycle.subscribe);
    }

    handleHtmlRemoved() {
        let plugin = this.component.getPlugin();
        if (plugin == null) {
            return;
        }

        this.invokePluginHook(plugin, "offEventListeners", [this.component, this.resolveHostContext(plugin)]);

        let visible = this.component.isVisible();
        let lifecycle = this.resolveLifecycleState(plugin, {
            visible: visible,
            inserted: false
        });
        this.traceLifecycle("PLUGIN_RUNTIME_HTML_REMOVED", plugin, visible, false, true, lifecycle);
        this.pushAcceptState(plugin, lifecycle.accept);
        this.pushSubscribeState(plugin, lifecycle.subscribe);
    }

    handleComponentVisible(event) {
        let plugin = this.component.getPlugin();
        if (plugin == null) {
            return;
        }

        this.invokePluginHook(plugin, "componentVisible", [event, this.resolveHostContext(plugin)]);

        let inserted = this.component.isDocumentInserted();
        let lifecycle = this.resolveLifecycleState(plugin, {
            visible: true,
            inserted: inserted
        });
        this.traceLifecycle("PLUGIN_RUNTIME_COMPONENT_VISIBLE", plugin, true, inserted, true, lifecycle);
        if (!inserted) {
            return;
        }

        this.pushAcceptState(plugin, lifecycle.accept);
        this.pushSubscribeState(plugin, lifecycle.subscribe);
    }

    handleComponentHidden(event) {
        let plugin = this.component.getPlugin();
        if (plugin == null) {
            return;
        }

        this.invokePluginHook(plugin, "componentHidden", [event, this.resolveHostContext(plugin)]);

        let inserted = this.component.isDocumentInserted();
        let lifecycle = this.resolveLifecycleState(plugin, {
            visible: false,
            inserted: inserted
        });
        this.traceLifecycle("PLUGIN_RUNTIME_COMPONENT_HIDDEN", plugin, false, inserted, true, lifecycle);
        if (!inserted) {
            return;
        }

        this.pushAcceptState(plugin, lifecycle.accept);
        this.pushSubscribeState(plugin, lifecycle.subscribe);
    }

    refreshRuntimeState(plugin) {
        if (plugin == null) {
            return false;
        }

        let inserted = this.component.isDocumentInserted();
        let visible = this.component.isVisible();
        let lifecycle = this.resolveLifecycleState(plugin, {
            visible: visible,
            inserted: inserted
        });
        this.traceLifecycle("PLUGIN_RUNTIME_PROFILE_REFRESH", plugin, visible, inserted, inserted, lifecycle);
        this.pushAcceptState(plugin, lifecycle.accept);
        this.pushSubscribeState(plugin, lifecycle.subscribe);
        return true;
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

    resolveHostContext(plugin = null) {
        let component = this.component;
        return component != null && typeof component.getHostContext === "function"
            ? component.getHostContext(plugin)
            : null;
    }

    resolvePluginDefinition() {
        let component = this.component;
        return component != null && typeof component.getPluginDefinition === "function"
            ? component.getPluginDefinition()
            : null;
    }

    resolveRuntimeProfile() {
        let component = this.component;
        let definition = this.resolvePluginDefinition();
        let runtimeProfile = component != null && typeof component.getRuntimeProfile === "function"
            ? component.getRuntimeProfile()
            : null;
        return createVisualRuntimeProfileDescriptor(definition, {
            runtimeProfile: runtimeProfile
        });
    }

    resolveLifecycleState(plugin, {
        visible = false,
        inserted = false
    } = {}) {
        let profileDescriptor = this.resolveRuntimeProfile();
        let lifecycle = evaluateVisualRuntimeProfile(profileDescriptor.profile, {
            visible: visible,
            inserted: inserted
        });
        return {
            ...lifecycle,
            profile: profileDescriptor.profile,
            defaultProfile: profileDescriptor.defaultProfile,
            supportedProfiles: profileDescriptor.supportedProfiles
        };
    }

    pushAcceptState(plugin, state) {
        if (this.acceptPlugin !== plugin) {
            this.acceptPlugin = plugin;
            this.setStateAccept(false);
        }
        if (this.getStateAccept() === state) {
            return false;
        }

        this.setStateAccept(state);
        return this.sendBehaviorJob(SET_PLUGIN_ACCEPTING_MESSAGES, plugin, state);
    }

    pushSubscribeState(plugin, state) {
        if (this.subscribePlugin !== plugin) {
            this.subscribePlugin = plugin;
            this.setStateSubscribe(false);
        }
        if (this.getStateSubscribe() === state) {
            return false;
        }

        this.setStateSubscribe(state);
        return this.sendBehaviorJob(SET_PLUGIN_SUBSCRIPTIONS_ENABLED, plugin, state);
    }

    setStateAccept(state) {
        this.stateAccept = state === true;
        return this.stateAccept;
    }

    getStateAccept() {
        return this.stateAccept;
    }

    setStateSubscribe(state) {
        this.stateSubscribe = state === true;
        return this.stateSubscribe;
    }

    getStateSubscribe() {
        return this.stateSubscribe;
    }

    sendBehaviorJob(messageName, plugin, state) {
        let sender = this.component.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return false;
        }

        let target = createPluginRuntimeTarget(plugin);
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

    traceLifecycle(markerName, plugin, visible, inserted, inContainer, lifecycle) {
        traceLifecycleLocal(markerName, {
            pluginName: resolvePluginName(plugin),
            componentId: this.component.getId(),
            visible: visible,
            inserted: inserted,
            inContainer: inContainer,
            accept: lifecycle != null ? lifecycle.accept : undefined,
            subscribe: lifecycle != null ? lifecycle.subscribe : undefined,
            runtimeProfile: lifecycle != null ? lifecycle.profile : undefined,
            stateAccept: this.getStateAccept(),
            stateSubscribe: this.getStateSubscribe()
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
        let propertyName = propertyEvent.getPropertyName();
        if (propertyName === "PLUGIN_CHANGED") {
            this.runtimeSupport.handlePluginChanged(propertyEvent.getOldValue(), propertyEvent.getNewValue());
            return;
        }

        if (propertyName === "RUNTIME_PROFILE_CHANGED" || propertyName === "PLUGIN_DEFINITION_CHANGED") {
            let plugin = this.runtimeSupport.component.getPlugin();
            if (plugin != null) {
                this.runtimeSupport.refreshRuntimeState(plugin);
            }
        }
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
