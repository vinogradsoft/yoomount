import Container from "./Container";
import ExternalPluginHostUI from "./ui/ExternalPluginHostUI";
import Plugin from "./Plugin";
import PluginEmbeddingSupport from "./PluginEmbeddingSupport";
import PropertyEvent from "./event/PropertyEvent";
import {
    isSameHostedPluginRef,
    normalizeHostedPluginRef
} from "./HostedPluginReference";
import {normalizeContextSnapshot} from "./ContextSnapshot";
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

export const EXTERNAL_PLUGIN_HOST_HIDDEN_BINDING_MODES = Object.freeze({
    DETACH: "detach",
    KEEP_BOUND: "keep-bound"
});

function normalizeHiddenBindingMode(mode = null) {
    return mode === EXTERNAL_PLUGIN_HOST_HIDDEN_BINDING_MODES.KEEP_BOUND
        ? EXTERNAL_PLUGIN_HOST_HIDDEN_BINDING_MODES.KEEP_BOUND
        : EXTERNAL_PLUGIN_HOST_HIDDEN_BINDING_MODES.DETACH;
}

function isNativeElement(value) {
    if (value == null || typeof value !== "object") {
        return false;
    }
    if (typeof Element !== "undefined" && value instanceof Element) {
        return true;
    }
    return value.nodeType === 1 && typeof value.nodeName === "string";
}

function resolveNativeElement(value) {
    if (isNativeElement(value)) {
        return value;
    }
    if (value != null && typeof value.get === "function") {
        let element = value.get();
        return isNativeElement(element) ? element : null;
    }
    return null;
}

function findElementById(root, id) {
    if (!isNativeElement(root) || typeof id !== "string" || id.length < 1) {
        return null;
    }
    if (root.id === id) {
        return root;
    }
    return Array.from(root.querySelectorAll("[id]")).find((element) => element.id === id) || null;
}

function resolveSender(candidate = null) {
    if (candidate == null || typeof candidate !== "object") {
        return null;
    }
    if (typeof candidate.getSender === "function") {
        let sender = candidate.getSender();
        if (sender != null && typeof sender.sendMessage === "function") {
            return sender;
        }
    }
    return candidate.sender != null && typeof candidate.sender.sendMessage === "function"
        ? candidate.sender
        : null;
}

export default class ExternalPluginHost extends Container {

    constructor() {
        super();
        this.name = "ExternalPluginHost";
        this.target = null;
        this.hostedRuntimeProfile = null;
        this.ownerContext = null;
        this.hiddenBindingMode = EXTERNAL_PLUGIN_HOST_HIDDEN_BINDING_MODES.DETACH;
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

    setOwnerContext(context = null) {
        let oldValue = this.ownerContext;
        this.ownerContext = normalizeContextSnapshot(context);

        let event = new PropertyEvent(this, "HOSTED_OWNER_CONTEXT_CHANGED", oldValue, this.getOwnerContext());
        this.contextSupport.getSupport(this).executeEvent(event);
        this.notifyHostedPluginOwnerContextChanged();
        return true;
    }

    getOwnerContext() {
        return normalizeContextSnapshot(this.ownerContext);
    }

    setHiddenBindingMode(mode = null) {
        let oldValue = this.hiddenBindingMode;
        this.hiddenBindingMode = normalizeHiddenBindingMode(mode);
        if (oldValue === this.hiddenBindingMode) {
            return false;
        }

        let event = new PropertyEvent(this, "HOSTED_HIDDEN_BINDING_MODE_CHANGED", oldValue, this.hiddenBindingMode);
        this.contextSupport.getSupport(this).executeEvent(event);
        if (!this.isVisible() && !this.shouldKeepHostedPluginBoundWhenHidden()) {
            this.clearHostedPlugin();
        }
        return true;
    }

    getHiddenBindingMode() {
        return this.hiddenBindingMode;
    }

    shouldKeepHostedPluginBoundWhenHidden() {
        return this.getHiddenBindingMode() === EXTERNAL_PLUGIN_HOST_HIDDEN_BINDING_MODES.KEEP_BOUND;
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
        if (changed && !this.isVisible() && this.pluginContainer != null) {
            this.clearHostedPlugin();
        }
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

    setHostedPluginContainerVisible(visible) {
        let container = this.pluginContainer instanceof Plugin ? this.pluginContainer : null;
        return container != null && typeof container.setVisible === "function"
            ? container.setVisible(visible === true)
            : false;
    }

    getHostElement() {
        return resolveNativeElement(this.getHtml());
    }

    getHostedPluginContentElement() {
        let ui = this.getUI();
        return ui != null && typeof ui.resolveRoleTarget === "function"
            ? resolveNativeElement(ui.resolveRoleTarget(this, "content"))
            : null;
    }

    getHostedPluginElement(container = this.pluginContainer) {
        if (!(container instanceof Plugin)) {
            return null;
        }

        let element = typeof container.getHtml === "function"
            ? resolveNativeElement(container.getHtml())
            : null;
        if (element != null) {
            return element;
        }

        return findElementById(this.getHostedPluginContentElement() || this.getHostElement(), container.getId());
    }

    createHostedPluginContext(container = this.pluginContainer, {plugin = null} = {}) {
        if (!(container instanceof Plugin)) {
            return null;
        }

        let element = this.getHostedPluginElement(container);
        let hostedPlugin = plugin != null
            ? plugin
            : typeof container.getPlugin === "function"
                ? container.getPlugin()
                : null;
        if (hostedPlugin == null) {
            return null;
        }

        let sender = resolveSender(hostedPlugin) || resolveSender(container) || resolveSender(this);

        return {
            host: this,
            component: container,
            plugin: hostedPlugin,
            element: element,
            hostElement: this.getHostElement(),
            contentElement: this.getHostedPluginContentElement(),
            document: element != null ? element.ownerDocument : null,
            target: this.getTarget(),
            hostTarget: this.createRuntimeTarget(),
            ownerContext: this.getOwnerContext(),
            room: this.getRuntimeRoom(),
            visible: this.isVisible(),
            inserted: typeof container.isDocumentInserted === "function"
                ? container.isDocumentInserted()
                : false,
            runtimeProfile: typeof container.getRuntimeProfile === "function"
                ? container.getRuntimeProfile()
                : null,
            pluginDefinition: typeof container.getPluginDefinition === "function"
                ? container.getPluginDefinition()
                : null,
            sender: sender,
            sendMessage(message) {
                return sender != null && typeof sender.sendMessage === "function"
                    ? sender.sendMessage(message)
                    : false;
            }
        };
    }

    getHostedPluginContext() {
        return this.createHostedPluginContext(this.pluginContainer);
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
            hiddenBindingMode: this.getHiddenBindingMode(),
            hostedRuntimeProfile: this.getHostedRuntimeProfile(),
            requiredRuntimeProfile: this.getHostedPluginRuntimeProfile(),
            pluginBound: plugin != null,
            pluginName: pluginName,
            runtimeProfile: runtimeProfile,
            hostContextAvailable: this.getHostedPluginContext() != null,
            ownerContextAvailable: this.getOwnerContext() != null,
            elementAvailable: this.getHostedPluginElement(container) != null
        };
    }

    notifyHostedPluginOwnerContextChanged() {
        let container = this.pluginContainer instanceof Plugin ? this.pluginContainer : null;
        let plugin = container != null && typeof container.getPlugin === "function"
            ? container.getPlugin()
            : null;
        if (plugin == null || typeof plugin.ownerContextChanged !== "function") {
            return false;
        }

        plugin.ownerContextChanged(null, this.createHostedPluginContext(container, {plugin: plugin}));
        return true;
    }

    notifyHostedPluginLayoutChanged() {
        let container = this.pluginContainer instanceof Plugin ? this.pluginContainer : null;
        let plugin = container != null && typeof container.getPlugin === "function"
            ? container.getPlugin()
            : null;
        if (plugin == null || typeof plugin !== "object") {
            return false;
        }

        let context = this.createHostedPluginContext(container, {plugin: plugin});
        let handled = false;

        if (typeof plugin.componentLayoutChanged === "function") {
            plugin.componentLayoutChanged(null, context);
            handled = true;
        }
        if (typeof plugin.onLayoutChanged === "function") {
            plugin.onLayoutChanged(context);
            handled = true;
        }

        return handled;
    }

    notifyLayoutChanged() {
        return this.notifyHostedPluginLayoutChanged();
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
            this.setHostedPluginContainerVisible(true);
        } else if (this.shouldKeepHostedPluginBoundWhenHidden()) {
            this.setHostedPluginContainerVisible(false);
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

        if (hasOwn(state, "hiddenBindingMode")) {
            this.setHiddenBindingMode(state.hiddenBindingMode);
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
        if (this.getHiddenBindingMode() !== EXTERNAL_PLUGIN_HOST_HIDDEN_BINDING_MODES.DETACH) {
            state.hiddenBindingMode = this.getHiddenBindingMode();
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
