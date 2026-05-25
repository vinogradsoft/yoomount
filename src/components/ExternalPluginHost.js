import Container from "./Container";
import ExternalPluginHostUI from "./ui/ExternalPluginHostUI";
import Plugin from "./Plugin";
import PluginEmbeddingSupport from "./PluginEmbeddingSupport";
import PropertyEvent from "./event/PropertyEvent";
import {
    isSameHostedPluginRef,
    normalizeHostedPluginRef
} from "./HostedPluginReference";
import {normalizeVisualRuntimeProfile, VISUAL_RUNTIME_PROFILES} from "../bus/VisualRuntimeProfile";
import {
    createPlatformUiJobMessage,
    EXTERNAL_PLUGIN_HOST_HIDE,
    EXTERNAL_PLUGIN_HOST_SHOW,
    EXTERNAL_PLUGIN_HOST_TOGGLE
} from "../bus/PlatformUiMessageNames";

function cloneConfigValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneConfigValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneConfigValue(value[key]);
        }
        return result;
    }

    return value;
}

function resolveStateConfig(input = null) {
    return input != null && typeof input === "object" && input.state != null && typeof input.state === "object"
        ? input.state
        : null;
}

function hasOwn(value, propertyName) {
    return value != null
        && typeof value === "object"
        && Object.prototype.hasOwnProperty.call(value, propertyName);
}

export default class ExternalPluginHost extends Container {

    constructor() {
        super();
        this.name = "ExternalPluginHost";
        this.target = null;
        this.hostedRuntimeProfile = null;
        this.activateDeferred = true;
        this.pluginContainer = null;
        this.pluginEmbedding = new PluginEmbeddingSupport(this);
        this.setUI(ExternalPluginHostUI.createUi(this));
    }

    getName() {
        return this.name;
    }

    getType() {
        return "system";
    }

    getPluginEmbedding() {
        return this.pluginEmbedding;
    }

    getHostedPluginRuntimeProfile() {
        return this.hostedRuntimeProfile || VISUAL_RUNTIME_PROFILES.DOM_BOUND;
    }

    setHostedRuntimeProfile(runtimeProfile = null) {
        let oldValue = this.hostedRuntimeProfile;
        this.hostedRuntimeProfile = normalizeVisualRuntimeProfile(runtimeProfile);
        if (oldValue === this.hostedRuntimeProfile) {
            return false;
        }

        let event = new PropertyEvent(this, "HOSTED_RUNTIME_PROFILE_CHANGED", oldValue, this.hostedRuntimeProfile);
        this.contextSupport.getSupport(this).executeEvent(event);
        this.bindTarget();
        return true;
    }

    getHostedRuntimeProfile() {
        return this.hostedRuntimeProfile;
    }

    setActivateDeferred(activateDeferred = true) {
        let oldValue = this.activateDeferred;
        this.activateDeferred = activateDeferred !== false;
        if (oldValue === this.activateDeferred) {
            return false;
        }

        let event = new PropertyEvent(this, "HOSTED_ACTIVATE_DEFERRED_CHANGED", oldValue, this.activateDeferred);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getActivateDeferred() {
        return this.activateDeferred;
    }

    setTarget(pluginRef, {activateDeferred = this.getActivateDeferred()} = {}) {
        let target = normalizeHostedPluginRef(pluginRef);
        if (target == null) {
            return this.clearTarget();
        }

        let oldValue = this.target;
        let changed = !isSameHostedPluginRef(oldValue, target);
        this.target = target;
        if (changed) {
            let event = new PropertyEvent(this, "HOSTED_PLUGIN_TARGET_CHANGED", oldValue, this.getTarget());
            this.contextSupport.getSupport(this).executeEvent(event);
        }

        let bound = this.isVisible()
            ? this.bindTarget({activateDeferred: activateDeferred})
            : false;
        if (bound !== true && changed && this.isVisible()) {
            this.clearHostedPlugin();
        }
        return changed || bound;
    }

    getTarget() {
        return this.target != null ? cloneConfigValue(this.target) : null;
    }

    clearTarget() {
        let oldValue = this.target;
        if (oldValue == null) {
            return false;
        }

        this.target = null;
        this.clearHostedPlugin();
        let event = new PropertyEvent(this, "HOSTED_PLUGIN_TARGET_CHANGED", oldValue, null);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    bindTarget({activateDeferred = this.getActivateDeferred()} = {}) {
        let target = this.getTarget();
        if (target == null) {
            return false;
        }

        let pluginEmbedding = this.getPluginEmbedding();
        let binding = pluginEmbedding != null && typeof pluginEmbedding.bindPlugin === "function"
            ? pluginEmbedding.bindPlugin(target, {
                activateDeferred: activateDeferred,
                currentContainer: this.pluginContainer
            })
            : null;
        if (binding == null || binding.bound !== true || !(binding.container instanceof Plugin)) {
            return false;
        }

        this.attachPluginContainer(binding.container);
        return true;
    }

    attachPluginContainer(container) {
        if (!(container instanceof Plugin)) {
            return false;
        }

        if (this.pluginContainer != null && this.pluginContainer !== container) {
            this.clearHostedPlugin();
        }

        this.pluginContainer = container;
        if (container.getParent() !== this) {
            this.addTo("content", container);
        }
        return true;
    }

    clearHostedPlugin() {
        let container = this.pluginContainer;
        if (!(container instanceof Plugin)) {
            this.pluginContainer = null;
            return false;
        }

        let pluginEmbedding = this.getPluginEmbedding();
        if (pluginEmbedding != null && typeof pluginEmbedding.clearPluginContainer === "function") {
            pluginEmbedding.clearPluginContainer(container);
        }
        if (container.getParent() === this) {
            this.removeComponent(container);
        }
        this.pluginContainer = null;
        return true;
    }

    isHostedPluginBound() {
        let descriptor = this.getHostedPluginDescriptor();
        return descriptor.pluginBound === true;
    }

    getHostedPluginDescriptor() {
        let container = this.pluginContainer instanceof Plugin ? this.pluginContainer : null;
        let plugin = container != null && typeof container.getPlugin === "function"
            ? container.getPlugin()
            : null;
        let pluginName = plugin != null && typeof plugin.getName === "function"
            ? plugin.getName()
            : null;
        let runtimeProfile = container != null && typeof container.getRuntimeProfile === "function"
            ? container.getRuntimeProfile()
            : null;

        return {
            target: this.getTarget(),
            visible: this.isVisible(),
            activateDeferred: this.getActivateDeferred(),
            hostedRuntimeProfile: this.getHostedRuntimeProfile(),
            requiredRuntimeProfile: this.getHostedPluginRuntimeProfile(),
            pluginBound: plugin != null,
            pluginName: pluginName,
            runtimeProfile: runtimeProfile
        };
    }

    setHostVisible(visible) {
        let normalized = visible === true;
        if (this.isVisible() === normalized) {
            return true;
        }
        return this.setVisible(normalized);
    }

    toggleHostVisibility() {
        return this.setVisible(!this.isVisible());
    }

    requestVisibilityIntent(name, fallback) {
        let sender = typeof this.getSender === "function"
            ? this.getSender()
            : null;
        if (sender == null || typeof sender.sendMessage !== "function") {
            return typeof fallback === "function" ? fallback() : false;
        }

        let target = this.createRuntimeTarget();
        if (target == null) {
            return typeof fallback === "function" ? fallback() : false;
        }

        sender.sendMessage(createPlatformUiJobMessage(name, {
            target: target
        }, {
            room: this.getRuntimeRoom()
        }));
        return true;
    }

    requestShow() {
        return this.requestVisibilityIntent(
            EXTERNAL_PLUGIN_HOST_SHOW,
            () => this.setHostVisible(true)
        );
    }

    requestHide() {
        return this.requestVisibilityIntent(
            EXTERNAL_PLUGIN_HOST_HIDE,
            () => this.setHostVisible(false)
        );
    }

    requestToggle() {
        return this.requestVisibilityIntent(
            EXTERNAL_PLUGIN_HOST_TOGGLE,
            () => this.toggleHostVisibility()
        );
    }

    handlePluginRegistered(pluginRef) {
        let target = normalizeHostedPluginRef(pluginRef);
        if (target == null || !isSameHostedPluginRef(this.target, target)) {
            return false;
        }

        return this.isVisible()
            ? this.bindTarget({activateDeferred: false})
            : false;
    }

    setBus(bus) {
        super.setBus(bus);
        if (this.isVisible()) {
            this.bindTarget();
        }
    }

    setVisible(visible) {
        let changed = super.setVisible(visible);
        if (!changed) {
            return false;
        }

        if (this.isVisible()) {
            this.bindTarget();
        } else {
            this.clearHostedPlugin();
        }
        return true;
    }

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveStateConfig(object));
    }

    applyStateConfig(state = null) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        if (hasOwn(state, "visible")) {
            this.setVisible(state.visible === true);
        }
        if (hasOwn(state, "runtimeProfile")) {
            this.setHostedRuntimeProfile(state.runtimeProfile);
        }
        if (hasOwn(state, "activateDeferred")) {
            this.setActivateDeferred(state.activateDeferred);
        }
        if (hasOwn(state, "target")) {
            this.setTarget(state.target, {
                activateDeferred: this.getActivateDeferred()
            });
        }
        return true;
    }

    getStateEnvironment() {
        let state = {};
        let target = this.getTarget();
        if (target != null) {
            state.target = target;
        }
        let runtimeProfile = this.getHostedRuntimeProfile();
        if (runtimeProfile != null) {
            state.runtimeProfile = runtimeProfile;
        }
        if (this.getActivateDeferred() !== true) {
            state.activateDeferred = false;
        }
        if (!this.isVisible()) {
            state.visible = false;
        }
        return Object.keys(state).length > 0 ? state : null;
    }

    toConfig() {
        let env = super.toConfig();
        if (Array.isArray(env.children)) {
            env.children = env.children.filter((child) => child != null && child.component !== "Plugin");
            if (env.children.length === 0) {
                delete env.children;
            }
        }

        let state = this.getStateEnvironment();
        if (state != null) {
            env.state = state;
        }
        return env;
    }
}
