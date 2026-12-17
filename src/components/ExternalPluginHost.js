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
import {createExternalPluginInstance} from "../bus/ExternalPluginEntryRuntime";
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

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function createSplitInstanceId(base = null, suffix = "split") {
    let resolvedBase = resolveString(base) || "externalPluginHost";
    let resolvedSuffix = resolveString(suffix) || "split";
    return resolvedBase + "-" + resolvedSuffix;
}

function cloneRuntimeContractWithInstance(component, suffix = "split") {
    let runtime = component != null && typeof component.getRuntimeContractEnvironment === "function"
        ? component.getRuntimeContractEnvironment()
        : null;
    if (runtime == null) {
        return null;
    }
    let cloned = cloneConfigValue(runtime);
    cloned.instanceId = createSplitInstanceId(cloned.instanceId || cloned.pluginId, suffix);
    return cloned;
}

function createDefinitionForTarget(definition = null, target = null) {
    let pluginId = resolveString(target != null ? target.pluginId : null);
    let instanceId = resolveString(target != null ? target.instanceId : null);
    if (definition == null || typeof definition !== "object" || pluginId == null) {
        return null;
    }

    let cloned = cloneConfigValue(definition);
    cloned.pluginId = pluginId;
    cloned.runtime = cloned.runtime != null && typeof cloned.runtime === "object" ? cloned.runtime : {};
    cloned.runtime.instanceId = instanceId;
    cloned.registerMeta = cloned.registerMeta != null && typeof cloned.registerMeta === "object" ? cloned.registerMeta : {};
    cloned.registerMeta.target = cloned.registerMeta.target != null && typeof cloned.registerMeta.target === "object"
        ? cloned.registerMeta.target
        : {};
    cloned.registerMeta.target.pluginId = pluginId;
    cloned.registerMeta.target.instanceId = instanceId;
    return cloned;
}

function resolveGlobalPluginEntryPoint(pluginId = null) {
    let resolvedPluginId = resolveString(pluginId);
    let root = typeof globalThis !== "undefined" ? globalThis : null;
    return root != null && resolvedPluginId != null
        ? root[resolvedPluginId] || null
        : null;
}

function hasRuntimePluginInstance(bus = null, target = null) {
    let resolver = bus != null && typeof bus.getPluginInstanceResolver === "function"
        ? bus.getPluginInstanceResolver()
        : null;
    if (resolver == null || typeof resolver.resolve !== "function") {
        return false;
    }
    let instanceId = resolveString(target != null ? target.instanceId : null);
    if (instanceId != null && typeof resolver.resolveByInstanceId === "function") {
        return resolver.resolveByInstanceId(instanceId) != null;
    }
    return resolver.resolve(target) != null;
}

function hasExactPluginDefinition(registry = null, target = null) {
    if (registry == null || target == null) {
        return false;
    }
    if (typeof registry.resolveDefinitionIndex === "function") {
        return registry.resolveDefinitionIndex(target) !== -1;
    }
    return typeof registry.getDefinition === "function"
        ? registry.getDefinition(target) != null
        : false;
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
        let container = this.pluginContainer;
        if (container instanceof Plugin) {
            container.setRuntimeProfile(this.getPluginEmbedding().resolveRuntimeProfile(
                this.getTarget(), container.getPluginDefinition()
            ));
        }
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

    shouldPreserveDomOnReparent() {
        return this.getHostedPluginRuntimeProfile() === VISUAL_RUNTIME_PROFILES.DOM_BOUND ||
            this.shouldKeepHostedPluginBoundWhenHidden();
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
        if (changed) {
            this.clearHostedPlugin();
        }
        this.target = target;
        if (changed) {
            let event = new PropertyEvent(this, "HOSTED_PLUGIN_TARGET_CHANGED", oldValue, this.getTarget());
            this.contextSupport.getSupport(this).executeEvent(event);
        }

        let bound = this.isVisible()
            ? this.bindTarget({activateDeferred: activateDeferred})
            : false;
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

        this.clearHostedPlugin();
        this.target = null;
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

    createSplitTarget({
        suffix = "split"
    } = {}) {
        let target = this.getTarget();
        if (target == null || resolveString(target.pluginId) == null) {
            return null;
        }

        let bus = this.getBus();
        let definitionRegistry = this.getPluginEmbedding().getPluginDefinitionRegistry();
        let base = resolveString(target.instanceId) || target.pluginId;
        let index = 0;
        while (index < 1000) {
            let candidateSuffix = index === 0 ? suffix : suffix + "-" + index;
            let candidate = {
                pluginId: target.pluginId,
                instanceId: createSplitInstanceId(base, candidateSuffix)
            };
            let registered = hasExactPluginDefinition(definitionRegistry, candidate);
            if (!registered && !hasRuntimePluginInstance(bus, candidate)) {
                return candidate;
            }
            index++;
        }

        return null;
    }

    registerSplitPluginTarget(target = null) {
        let normalizedTarget = normalizeHostedPluginRef(target);
        if (normalizedTarget == null) {
            return null;
        }

        let bus = this.getBus();
        let pluginEmbedding = this.getPluginEmbedding();
        let definitionRegistry = pluginEmbedding.getPluginDefinitionRegistry();
        let sourceDefinition = pluginEmbedding.getPluginDefinition(this.getTarget());
        let splitDefinition = createDefinitionForTarget(sourceDefinition, normalizedTarget);
        if (definitionRegistry == null
            || typeof definitionRegistry.upsert !== "function"
            || splitDefinition == null) {
            return null;
        }

        definitionRegistry.upsert(splitDefinition);
        if (hasRuntimePluginInstance(bus, normalizedTarget)) {
            return splitDefinition;
        }

        let entryPoint = resolveGlobalPluginEntryPoint(normalizedTarget.pluginId);
        if (bus == null || typeof bus.registerPlugin !== "function" || entryPoint == null) {
            return null;
        }

        let plugin = createExternalPluginInstance(entryPoint, {
            pluginId: normalizedTarget.pluginId,
            definition: splitDefinition
        });
        bus.registerPlugin(plugin);
        return splitDefinition;
    }

    createSplitView({
        targetContextId = null
    } = {}) {
        let suffix = resolveString(targetContextId) || "split";
        let splitTarget = this.createSplitTarget({suffix: suffix});
        if (splitTarget == null || this.registerSplitPluginTarget(splitTarget) == null) {
            return null;
        }

        let host = new ExternalPluginHost();
        if (typeof this.getComponentConfigName === "function" && typeof host.setComponentConfigName === "function") {
            host.setComponentConfigName(this.getComponentConfigName());
        }
        let runtime = cloneRuntimeContractWithInstance(this, suffix);
        if (runtime != null && typeof host.setRuntimeContract === "function") {
            host.setRuntimeContract(runtime);
        }
        host.setHiddenBindingMode(this.getHiddenBindingMode());
        host.setActivateDeferred(this.getActivateDeferred());
        host.setHostedRuntimeProfile(this.getHostedRuntimeProfile());
        host.setVisible(this.isVisible());
        host.setTarget(splitTarget);
        return host;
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
            return true;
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
        return this.requestRuntimeIntent(name, {}, createPlatformUiJobMessage, fallback);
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
