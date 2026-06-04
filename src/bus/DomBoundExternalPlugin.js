import {normalizeRuntimeTransportDescriptors} from "./RuntimePluginContract";
import {resolvePluginInstanceId} from "./PluginInstanceIdentity";
import {normalizePluginRuntimeTarget} from "./PluginRuntimeTarget";

function resolveObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value)
        ? value
        : null;
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolveBoolean(value) {
    return typeof value === "boolean" ? value : null;
}

function resolveInteger(value) {
    return Number.isInteger(value) ? value : null;
}

function resolveNativeElement(value) {
    return typeof Element !== "undefined" && value instanceof Element
        ? value
        : null;
}

function hasOwn(value, propertyName) {
    return value != null
        && typeof value === "object"
        && Object.prototype.hasOwnProperty.call(value, propertyName);
}

function hasRuntimeTargetMeta(meta = null) {
    let object = resolveObject(meta);
    let target = resolveObject(object != null ? object.target : null);
    return resolveString(target != null ? target.pluginId : null) != null &&
        resolveString(target != null ? target.instanceId : null) != null;
}

function normalizeExternalCommandTarget(target = null) {
    let normalized = normalizePluginRuntimeTarget(target);
    if (normalized == null ||
        resolveString(normalized.pluginId) == null ||
        resolveString(normalized.instanceId) == null) {
        throw new Error("External plugin command target must declare pluginId and instanceId.");
    }

    return {
        pluginId: normalized.pluginId,
        instanceId: normalized.instanceId
    };
}

function normalizeExternalTransportDescriptors(descriptors = null, room = null) {
    return normalizeRuntimeTransportDescriptors(resolveObject(descriptors) || {}, {
        room: room
    }) || {
        accept: {},
        publish: {},
        subscribe: {}
    };
}

function cloneTransportHandlers(handlers = null) {
    let source = resolveObject(handlers) || {};
    return {
        accept: resolveObject(source.accept) || {},
        subscribe: resolveObject(source.subscribe) || {}
    };
}

export function createExternalRuntimeMessage(name, meta = {}, options = {}) {
    let runtimeOptions = resolveObject(options) || {};
    let body = {
        name: name,
        meta: resolveObject(meta) || {}
    };
    let family = resolveString(runtimeOptions.family);
    let room = resolveString(runtimeOptions.room);
    let semantic = resolveString(runtimeOptions.semantic);
    let transient = resolveBoolean(runtimeOptions.transient);
    let priority = resolveInteger(runtimeOptions.priority);
    let sessionId = resolveString(runtimeOptions.sessionId);

    if (family != null) {
        body.family = family;
    }
    if (room != null) {
        body.room = room;
    }
    if (semantic != null) {
        body.semantic = semantic;
    }
    if (transient != null) {
        body.transient = transient;
    }
    if (priority != null) {
        body.priority = priority;
    }
    if (sessionId != null) {
        body.sessionId = sessionId;
    }

    return {
        head: "job",
        body: body
    };
}

export default class DomBoundExternalPlugin {

    constructor({
        pluginId,
        title = pluginId,
        type = "visible",
        html = "",
        room = null,
        instanceId = null,
        transport = null,
        handlers = null
    } = {}) {
        this.pluginId = resolveString(pluginId);
        if (this.pluginId == null) {
            throw new Error("DomBoundExternalPlugin requires a non-empty pluginId.");
        }
        this.title = resolveString(title) || this.pluginId || "External plugin";
        this.type = resolveString(type) || "visible";
        this.html = typeof html === "string" ? html : "";
        this.room = resolveString(room);
        this.instanceId = resolveString(instanceId);
        this.transportDescriptors = normalizeExternalTransportDescriptors(transport, this.room);
        this.transportHandlers = cloneTransportHandlers(handlers);
        this.context = null;
        this.component = null;
        this.sender = null;
        this.mounted = false;
        this.mountedElement = null;
    }

    getName() {
        return this.pluginId;
    }

    getTitle() {
        return this.title;
    }

    getType() {
        return this.type;
    }

    getHtml() {
        return this.html;
    }

    getRoom() {
        return this.room;
    }

    getInstanceId() {
        return this.instanceId;
    }

    getRuntimeRoom() {
        return this.getRoom();
    }

    setSender(sender = null) {
        this.sender = sender || null;
    }

    getSender() {
        return this.sender;
    }

    getTransportMessageDescriptors() {
        return this.transportDescriptors;
    }

    getTransportHandlers() {
        return this.transportHandlers;
    }

    normalizeTransportDescriptors(descriptors = null, {
        room = this.getRoom()
    } = {}) {
        return normalizeExternalTransportDescriptors(descriptors, room);
    }

    getTransportMessageDescriptor(section, name) {
        let descriptors = resolveObject(this.getTransportMessageDescriptors());
        let scopedDescriptors = resolveObject(descriptors != null ? descriptors[section] : null);
        return resolveObject(scopedDescriptors != null ? scopedDescriptors[name] : null);
    }

    getTargetMeta() {
        return {
            pluginId: this.getName(),
            instanceId: resolvePluginInstanceId(this) || this.instanceId
        };
    }

    isTargetMetaSelf(target = null) {
        let normalized = normalizePluginRuntimeTarget(target);
        if (normalized == null) {
            return false;
        }

        let ownTarget = this.getTargetMeta();
        let pluginId = resolveString(normalized.pluginId);
        let instanceId = resolveString(normalized.instanceId);
        let ownPluginId = resolveString(ownTarget.pluginId);
        let ownInstanceId = resolveString(ownTarget.instanceId);
        return pluginId != null &&
            instanceId != null &&
            ownPluginId != null &&
            ownInstanceId != null &&
            pluginId === ownPluginId &&
            instanceId === ownInstanceId;
    }

    isMessageTargetedToSelf(event = null) {
        let meta = this.getMessageMeta(event);
        return this.isTargetMetaSelf(meta.target);
    }

    updateLifecycleContext(component = null, context = null) {
        if (component != null) {
            this.component = component;
        }
        if (context != null) {
            this.context = context;
        }
        return this.context;
    }

    getLifecycleContext() {
        return this.context;
    }

    getOwnerContext(context = this.context) {
        let lifecycleContext = resolveObject(context);
        let ownerContext = resolveObject(lifecycleContext != null ? lifecycleContext.ownerContext : null);
        if (ownerContext == null) {
            return null;
        }

        let result = Object.assign({}, ownerContext);
        result.contextData = this.getOwnerContextData(context);
        return result;
    }

    getOwnerContextData(context = this.context) {
        let lifecycleContext = resolveObject(context);
        let ownerContext = resolveObject(lifecycleContext != null ? lifecycleContext.ownerContext : null);
        let contextData = resolveObject(ownerContext != null ? ownerContext.contextData : null);
        return contextData != null ? Object.assign({}, contextData) : {};
    }

    getOwnerContextId(context = this.context) {
        let ownerContext = this.getOwnerContext(context);
        if (ownerContext == null) {
            return null;
        }
        if (typeof ownerContext.tabId === "string" && ownerContext.tabId.length > 0) {
            return ownerContext.tabId;
        }
        if (typeof ownerContext.contextId === "string" && ownerContext.contextId.length > 0) {
            return ownerContext.contextId;
        }

        let descriptor = resolveObject(ownerContext.descriptor);
        return typeof (descriptor != null ? descriptor.contextId : null) === "string" &&
            descriptor.contextId.length > 0
            ? descriptor.contextId
            : null;
    }

    getOwnerContextValue(name, fallbackValue = null, context = this.context) {
        if (typeof name !== "string" || name.length < 1) {
            return fallbackValue;
        }

        let contextData = this.getOwnerContextData(context);
        return hasOwn(contextData, name) ? contextData[name] : fallbackValue;
    }

    createOwnerContextMeta(extra = {}, context = this.context) {
        let meta = Object.assign(
            {},
            this.getOwnerContextData(context),
            resolveObject(extra) || {}
        );
        let contextId = this.getOwnerContextId(context);
        if (contextId != null) {
            meta.contextId = contextId;
        }
        meta.target = this.getTargetMeta();
        return meta;
    }

    createCommandMeta(target, extra = {}) {
        let object = resolveObject(extra) || {};
        if (hasOwn(object, "target")) {
            throw new Error("External plugin command meta target must be passed as the target argument.");
        }

        return {
            ...object,
            target: normalizeExternalCommandTarget(target)
        };
    }

    getMessageMeta(event = null) {
        let directMeta = resolveObject(event != null ? event.meta : null);
        if (directMeta != null) {
            return Object.assign({}, directMeta);
        }

        let body = resolveObject(event != null ? event.body : null);
        let bodyMeta = resolveObject(body != null ? body.meta : null);
        return bodyMeta != null ? Object.assign({}, bodyMeta) : {};
    }

    hasMessageMetaValue(event = null, name = null) {
        if (typeof name !== "string" || name.length < 1) {
            return false;
        }

        return hasOwn(this.getMessageMeta(event), name);
    }

    getMessageMetaValue(event = null, name = null, fallbackValue = null) {
        if (typeof name !== "string" || name.length < 1) {
            return fallbackValue;
        }

        let meta = this.getMessageMeta(event);
        return hasOwn(meta, name) ? meta[name] : fallbackValue;
    }

    resolveMountElement(context = this.context) {
        return resolveNativeElement(context != null ? context.element : null);
    }

    isElementMountable(element) {
        return resolveNativeElement(element) != null && element.isConnected === true;
    }

    init(component, context) {
        this.updateLifecycleContext(component, context);
        this.onInit(component, context);
        this.mount(context);
    }

    terminate(component = this.component, context = this.context) {
        this.unmount();
        this.onTerminate(component, context);
        this.component = null;
        this.context = null;
    }

    onEventListeners(component, context) {
        this.updateLifecycleContext(component, context);
        this.mount(this.context);
    }

    offEventListeners() {
        this.unmount();
    }

    componentVisible(event, context) {
        this.updateLifecycleContext(null, context);
        this.mount(this.context, {layout: false});
        this.onVisible(event, this.context);
        this.layout();
    }

    componentHidden(event, context) {
        this.updateLifecycleContext(null, context);
        this.onHidden(event, this.context);
    }

    componentLayoutChanged(event, context) {
        this.updateLifecycleContext(null, context);
        this.mount(this.context, {layout: false});
        this.onLayoutChanged(event, this.context);
        this.layout();
    }

    ownerContextChanged(event, context) {
        this.updateLifecycleContext(null, context);
        this.onOwnerContextChanged(event, this.context);
    }

    mount(context = this.context, {layout = true} = {}) {
        let element = this.resolveMountElement(context);
        if (!this.isElementMountable(element)) {
            return false;
        }

        if (this.mounted === true && this.mountedElement === element) {
            if (layout === true) {
                this.layout();
            }
            return true;
        }
        if (this.mounted === true) {
            this.unmount();
        }

        this.mountedElement = element;
        let result = this.onMount(element, context);
        if (result === false) {
            this.mountedElement = null;
            this.mounted = false;
            return false;
        }

        this.mounted = true;
        if (layout === true) {
            this.layout();
        }
        return true;
    }

    unmount() {
        if (this.mounted !== true && this.mountedElement == null) {
            return false;
        }

        let element = this.mountedElement;
        let context = this.context;
        this.onUnmount(element, context);
        this.mounted = false;
        this.mountedElement = null;
        return true;
    }

    layout() {
        if (this.mounted !== true) {
            return false;
        }
        return this.onLayout(this.mountedElement, this.context) !== false;
    }

    createRuntimeMessageOptions(name, {
        section = "publish",
        family = null,
        room = null,
        semantic = null,
        transient = null,
        priority = null,
        sessionId = null,
        requireDescriptor = false
    } = {}) {
        let descriptor = this.getTransportMessageDescriptor(section, name);
        if (requireDescriptor === true && descriptor == null) {
            throw new Error(
                "External plugin message " + name + " must be declared in " + section +
                " transport descriptors before using the typed helper."
            );
        }

        let descriptorFamily = resolveString(descriptor != null ? descriptor.family : null);
        let expectedFamily = resolveString(family);
        if (descriptorFamily != null && expectedFamily != null && descriptorFamily !== expectedFamily) {
            throw new Error(
                "External plugin message " + name + " is declared as " + descriptorFamily +
                " and cannot be sent as " + expectedFamily + "."
            );
        }

        let resolvedTransient = resolveBoolean(transient);
        if (resolvedTransient == null) {
            resolvedTransient = resolveBoolean(descriptor != null ? descriptor.transient : null);
        }

        return {
            family: expectedFamily || descriptorFamily,
            room: resolveString(room) || resolveString(descriptor != null ? descriptor.room : null),
            semantic: resolveString(semantic) || resolveString(descriptor != null ? descriptor.semantic : null),
            transient: resolvedTransient,
            priority: resolveInteger(priority),
            sessionId: resolveString(sessionId)
        };
    }

    send(name, meta = {}, options = {}) {
        let message = createExternalRuntimeMessage(name, meta, options);
        if (this.sender != null && typeof this.sender.sendMessage === "function") {
            this.sender.sendMessage(message);
            return true;
        }

        let context = this.context;
        if (context != null && typeof context.sendMessage === "function") {
            context.sendMessage(message);
            return true;
        }

        return false;
    }

    publishFact(name, meta = {}, options = {}) {
        return this.send(name, meta, this.createRuntimeMessageOptions(name, {
            ...(resolveObject(options) || {}),
            section: "publish",
            family: "fact",
            requireDescriptor: true
        }));
    }

    publishOwnerContextFact(name, extra = {}, options = {}) {
        let messageOptions = resolveObject(options) || {};
        return this.publishFact(
            name,
            this.createOwnerContextMeta(extra, messageOptions.context),
            messageOptions
        );
    }

    sendCommand(name, meta = {}, options = {}) {
        let messageOptions = this.createRuntimeMessageOptions(name, {
            ...(resolveObject(options) || {}),
            section: "publish",
            family: "command",
            requireDescriptor: true
        });

        if (!hasRuntimeTargetMeta(meta)) {
            throw new Error(
                "External plugin command " + name +
                " must declare meta.target.pluginId and meta.target.instanceId."
            );
        }

        return this.send(name, meta, messageOptions);
    }

    sendCommandTo(target, name, extra = {}, options = {}) {
        return this.sendCommand(name, this.createCommandMeta(target, extra), options);
    }

    onInit(component, context) {
    }

    onTerminate(component, context) {
    }

    onMount(element, context) {
    }

    onUnmount(element, context) {
    }

    onVisible(event, context) {
    }

    onHidden(event, context) {
    }

    onLayoutChanged(event, context) {
    }

    onOwnerContextChanged(event, context) {
    }

    onLayout(element, context) {
    }
}
