import ContextSupport from "./ContextSupport";
import PropertyEvent from "./event/PropertyEvent";
import ComponentEvent from "./event/ComponentEvent";
import DocumentEvent from "./event/DocumentEvent";
import Rectangle from "./utils/Rectangle";
import Point from "./utils/Point";
import {
    acceptsRuntimeCommand,
    cloneRuntimeContractValue,
    normalizeRuntimeCapabilityDeclarations,
    normalizeRuntimeTransportDescriptors
} from "../bus/RuntimePluginContract";
import {normalizePluginRuntimeTarget} from "../bus/PluginRuntimeTarget";
import {createJobMessage} from "../bus/BusJobMessage";
import {
    cloneDndCapabilities,
    createDndDraggableCapability
} from "../dnd/DnDCapabilityDescriptor";

function resolveRuntimeMessageOptions(options = {}) {
    return options != null && typeof options === "object"
        ? cloneRuntimeContractValue(options)
        : {};
}

function createCommandMessageOptions(options = {}) {
    let input = resolveRuntimeMessageOptions(options);
    return {
        ...input,
        family: "command",
        semantic: typeof input.semantic === "string" ? input.semantic : "semantic",
        transient: typeof input.transient === "boolean" ? input.transient : false
    };
}

function createFactMessageOptions(options = {}) {
    let input = resolveRuntimeMessageOptions(options);
    return {
        ...input,
        family: "fact",
        semantic: typeof input.semantic === "string" ? input.semantic : "semantic",
        transient: typeof input.transient === "boolean" ? input.transient : false
    };
}

export default class Component {

    constructor() {
        this.id;
        this.contextSupport = new ContextSupport();
        this.ui;
        this.sender = null;
        this.x;
        this.y;
        this.width;
        this.height;
        this.documentChangeListeners = new Map();
        this.documentInserted = false;
        this.html;
        this.menu = null;
        this.visible = true;
        this.lastUiAvailability = false;
        this.componentListeners = new Map();
        this.role = null;
        this.roleTemplate = null;
        this.menuManager = null;
        this.name = 'Component';
        this.draggableProgram = null;
        this.runtimePluginId = null;
        this.runtimeInstanceId = null;
        this.runtimeRoom = null;
        this.runtimeTransportDescriptors = null;
        this.runtimeCapabilityDeclarations = null;
        this.componentConfigName = null;
        this.parent = null;
        this.domReparenting = false;
    }

    getDraggableProgram() {
        return this.draggableProgram;
    }

    setDraggableProgram(draggableProgram) {
        let normalized = draggableProgram == null ? null : draggableProgram;
        if (this.draggableProgram === normalized) {
            return false;
        }

        let oldValue = this.draggableProgram;
        this.draggableProgram = normalized;
        let event = new PropertyEvent(this, 'COMPONENT_DRAGGABLE_PROGRAM_CHANGED', oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getName() {
        return this.name;
    }

    setDomReparenting(active) {
        this.domReparenting = active === true;
        return this.domReparenting;
    }

    isDomReparenting() {
        return this.domReparenting === true;
    }

    setComponentConfigName(componentName) {
        this.componentConfigName = typeof componentName === "string" && componentName.length > 0
            ? componentName
            : null;
        return this.componentConfigName;
    }

    getComponentConfigName() {
        return this.componentConfigName != null
            ? this.componentConfigName
            : this.constructor.name;
    }

    setName(name) {
        let oldValue = this.name;
        this.name = name;
        let event = new PropertyEvent(this, 'COMPONENT_NAME_CHANGED', oldValue, name);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setRuntimePluginId(pluginId) {
        this.runtimePluginId = typeof pluginId === "string" && pluginId.length > 0
            ? pluginId
            : null;
        return this.runtimePluginId;
    }

    getRuntimePluginId() {
        return this.runtimePluginId;
    }

    setRuntimeInstanceId(instanceId) {
        this.runtimeInstanceId = typeof instanceId === "string" && instanceId.length > 0
            ? instanceId
            : null;
        return this.runtimeInstanceId;
    }

    getRuntimeInstanceId() {
        return this.runtimeInstanceId;
    }

    setRuntimeRoom(room) {
        this.runtimeRoom = typeof room === "string" && room.length > 0
            ? room
            : null;
        return this.runtimeRoom;
    }

    getRuntimeRoom() {
        return this.runtimeRoom;
    }

    setRuntimeTransportDescriptors(transport = null) {
        this.runtimeTransportDescriptors = normalizeRuntimeTransportDescriptors(transport, {
            room: this.getRuntimeRoom()
        });
        return this.runtimeTransportDescriptors;
    }

    hasRuntimeTransportDescriptors() {
        return this.runtimeTransportDescriptors != null;
    }

    getRuntimeTransportDescriptors() {
        return this.runtimeTransportDescriptors != null
            ? cloneRuntimeContractValue(this.runtimeTransportDescriptors)
            : null;
    }

    setRuntimeCapabilityDeclarations(capabilities = null) {
        this.runtimeCapabilityDeclarations = normalizeRuntimeCapabilityDeclarations(capabilities, {
            room: this.getRuntimeRoom()
        });
        return this.runtimeCapabilityDeclarations;
    }

    hasRuntimeCapabilityDeclarations() {
        return this.runtimeCapabilityDeclarations != null;
    }

    getRuntimeCapabilityDeclarations() {
        return this.runtimeCapabilityDeclarations != null
            ? cloneRuntimeContractValue(this.runtimeCapabilityDeclarations)
            : null;
    }

    setRuntimeIdentity(identity = null) {
        if (identity == null || typeof identity !== "object") {
            return false;
        }

        if (Object.prototype.hasOwnProperty.call(identity, "instanceName")) {
            throw new Error("Component runtime instance identity must use instanceId");
        }

        if (Object.prototype.hasOwnProperty.call(identity, "pluginId")) {
            this.setRuntimePluginId(identity.pluginId);
        }
        if (Object.prototype.hasOwnProperty.call(identity, "instanceId")) {
            this.setRuntimeInstanceId(identity.instanceId);
        }
        if (Object.prototype.hasOwnProperty.call(identity, "room")) {
            this.setRuntimeRoom(identity.room);
        }

        return true;
    }

    setRuntimeContract(contract = null) {
        if (contract == null || typeof contract !== "object") {
            return false;
        }

        this.setRuntimeIdentity(contract);
        if (Object.prototype.hasOwnProperty.call(contract, "transport")) {
            this.setRuntimeTransportDescriptors(contract.transport);
        }
        if (Object.prototype.hasOwnProperty.call(contract, "capabilities")) {
            this.setRuntimeCapabilityDeclarations(contract.capabilities);
        }

        return true;
    }

    getRuntimeIdentity() {
        return {
            pluginId: this.getRuntimePluginId(),
            instanceId: this.getRuntimeInstanceId(),
            room: this.getRuntimeRoom()
        };
    }

    createRuntimeTarget() {
        let pluginId = this.getRuntimePluginId();
        if (pluginId == null && typeof this.getName === "function") {
            pluginId = this.getName();
        }

        let instanceId = this.getRuntimeInstanceId();
        if (pluginId == null && instanceId == null) {
            return null;
        }
        return {
            pluginId: pluginId,
            instanceId: instanceId
        };
    }

    matchesRuntimeTarget(target = null) {
        let expected = normalizePluginRuntimeTarget(target);
        if (expected == null) {
            return false;
        }

        let actual = this.createRuntimeTarget();
        if (actual == null) {
            return false;
        }

        if (expected.pluginId != null && actual.pluginId !== expected.pluginId) {
            return false;
        }
        if (expected.instanceId != null && actual.instanceId !== expected.instanceId) {
            return false;
        }

        return true;
    }

    createRuntimeIntentMeta(meta = {}) {
        let target = this.createRuntimeTarget();
        if (target == null) {
            return null;
        }

        return this.createRuntimeTargetIntentMeta(target, meta);
    }

    createRuntimeTargetIntentMeta(target, meta = {}) {
        let normalizedTarget = normalizePluginRuntimeTarget(target);
        if (normalizedTarget == null) {
            return null;
        }

        let input = meta != null && typeof meta === "object"
            ? meta
            : {};
        return {
            ...cloneRuntimeContractValue(input),
            target: normalizedTarget
        };
    }

    createRuntimeMessageOptions(options = {}) {
        let input = options != null && typeof options === "object"
            ? cloneRuntimeContractValue(options)
            : {};
        if (!Object.prototype.hasOwnProperty.call(input, "room")) {
            input.room = this.getRuntimeRoom();
        }
        return input;
    }

    createRuntimeJobMessage(name, meta = undefined, options = {}) {
        let messageOptions = this.createRuntimeMessageOptions(options);
        return createJobMessage(name, {
            meta: meta,
            family: messageOptions.family,
            room: messageOptions.room,
            semantic: messageOptions.semantic,
            transient: messageOptions.transient,
            priority: messageOptions.priority,
            sessionId: messageOptions.sessionId
        });
    }

    createRuntimeCommandJobMessage(name, meta = undefined, options = {}) {
        return this.createRuntimeJobMessage(name, meta, createCommandMessageOptions(options));
    }

    createRuntimeFactJobMessage(name, meta = undefined, options = {}) {
        return this.createRuntimeJobMessage(name, meta, createFactMessageOptions(options));
    }

    requestRuntimeIntent(name, meta = {}, createJobMessage, fallback = null) {
        if (typeof createJobMessage !== "function") {
            throw new Error("Component requestRuntimeIntent requires a job message factory.");
        }

        let sender = this.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return typeof fallback === "function" ? fallback() : false;
        }

        let messageMeta = this.createRuntimeIntentMeta(meta);
        if (messageMeta == null) {
            return typeof fallback === "function" ? fallback() : false;
        }

        const message = createJobMessage(name, messageMeta, this.createRuntimeMessageOptions());
        // A local request targets this component. Reject it before a drag or edit commits an optimistic change.
        if (message?.body?.family === "command" && !this.canRequestRuntimeCommand(name, message.body.room || null)) {
            return false;
        }
        sender.sendMessage(message);
        return true;
    }

    requestRuntimeIntentToTarget(name, target = null, meta = {}, createJobMessage, fallback = null, options = {}) {
        if (typeof createJobMessage !== "function") {
            throw new Error("Component requestRuntimeIntentToTarget requires a job message factory.");
        }

        let sender = this.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return typeof fallback === "function" ? fallback() : false;
        }

        let messageMeta = this.createRuntimeTargetIntentMeta(target, meta);
        if (messageMeta == null) {
            return typeof fallback === "function" ? fallback() : false;
        }

        sender.sendMessage(createJobMessage(name, messageMeta, this.createRuntimeMessageOptions(options)));
        return true;
    }

    requestRuntimeCommand(name, meta = {}, fallback = null, options = {}) {
        let commandOptions = resolveRuntimeMessageOptions(options);
        let createRuntimeCommandJobMessage = (messageName, messageMeta, messageOptions = {}) => {
            return this.createRuntimeCommandJobMessage(messageName, messageMeta, {
                ...resolveRuntimeMessageOptions(messageOptions),
                ...commandOptions
            });
        };

        return this.requestRuntimeIntent(name, meta, createRuntimeCommandJobMessage, fallback);
    }

    requestRuntimeCommandToTarget(name, target = null, meta = {}, fallback = null, options = {}) {
        let commandOptions = resolveRuntimeMessageOptions(options);
        let createRuntimeCommandJobMessage = (messageName, messageMeta, messageOptions = {}) => {
            return this.createRuntimeCommandJobMessage(messageName, messageMeta, {
                ...resolveRuntimeMessageOptions(messageOptions),
                ...commandOptions
            });
        };

        return this.requestRuntimeIntentToTarget(name, target, meta, createRuntimeCommandJobMessage, fallback);
    }

    publishRuntimeFact(name, meta = {}, createJobMessage, options = {}) {
        let resolvedCreateJobMessage = createJobMessage;
        let resolvedOptions = options;
        if (resolvedCreateJobMessage == null || typeof resolvedCreateJobMessage === "object") {
            resolvedOptions = resolvedCreateJobMessage != null ? resolvedCreateJobMessage : options;
            resolvedCreateJobMessage = (messageName, messageMeta, messageOptions = {}) => {
                return this.createRuntimeFactJobMessage(messageName, messageMeta, messageOptions);
            };
        }

        if (typeof resolvedCreateJobMessage !== "function") {
            throw new Error("Component publishRuntimeFact requires a job message factory.");
        }

        let sender = this.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return false;
        }

        let messageMeta = meta != null && typeof meta === "object"
            ? cloneRuntimeContractValue(meta)
            : {};
        sender.sendMessage(resolvedCreateJobMessage(name, messageMeta, this.createRuntimeMessageOptions(resolvedOptions)));
        return true;
    }

    getRuntimeIdentityEnvironment() {
        let runtime = this.getRuntimeIdentity();
        let env = {};
        if (runtime.pluginId != null) {
            env.pluginId = runtime.pluginId;
        }
        if (runtime.instanceId != null) {
            env.instanceId = runtime.instanceId;
        }
        if (runtime.room != null) {
            env.room = runtime.room;
        }

        return Object.keys(env).length > 0 ? env : null;
    }

    getRuntimeContractEnvironment() {
        let env = this.getRuntimeIdentityEnvironment() || {};
        if (this.hasRuntimeTransportDescriptors()) {
            env.transport = this.getRuntimeTransportDescriptors();
        }
        if (this.hasRuntimeCapabilityDeclarations()) {
            env.capabilities = this.getRuntimeCapabilityDeclarations();
        }

        return Object.keys(env).length > 0 ? env : null;
    }

    getTransportMessageDescriptors() {
        let configured = this.getRuntimeTransportDescriptors();
        return configured != null
            ? configured
            : {
                accept: {},
                publish: {},
                subscribe: {}
            };
    }

    getCapabilityDeclarations() {
        let configured = this.getRuntimeCapabilityDeclarations();
        return configured != null ? configured : [];
    }

    getCapabilityApi() {
        return null;
    }

    getDndCapabilityDeclarations() {
        return cloneDndCapabilities([
            createDndDraggableCapability(this)
        ]);
    }

    setBus(bus) {
        let oldValue = this.bus;
        this.bus = bus;
        this.ui?.attachToEditor?.(this, bus, oldValue);
        let event = new PropertyEvent(this, 'BUS_CHANGED', oldValue, bus);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getBus() {
        return this.bus;
    }

    canRequestRuntimeCommand(name, room = this.getRuntimeRoom()) {
        return this.acceptedRuntimeCommands == null || acceptsRuntimeCommand(this.acceptedRuntimeCommands, name, room);
    }

    setSender(sender, accept = null) {
        this.sender = sender || null;
        this.acceptedRuntimeCommands = this.sender ? accept : null;
        return this.sender;
    }

    getSender() {
        return this.sender;
    }

    setRole(role) {
        let oldValue = this.role;
        this.role = role;
        let event = new PropertyEvent(this, 'ROLE_CHANGED', oldValue, role);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getRole() {
        return this.role;
    }

    setParent(parent) {
        let oldValue = this.parent;
        this.parent = parent;
        let event = new PropertyEvent(this, this.contextSupport.COMPONENT_PARENT_CHANGED, oldValue, parent);
        this.contextSupport.getSupport(this).executeEvent(event);
        this.refreshUiAvailability();
    }

    getParent() {
        return this.parent;
    }

    getTopAncestor() {
        let parent = this.getParent();
        if (parent === null) {
            return this;
        }
        return parent.getTopAncestor();
    }

    setRoleTemplate(roleTemplate) {
        let oldValue = this.roleTemplate;
        this.roleTemplate = roleTemplate;
        let event = new PropertyEvent(this, 'ROLE_TEMPLATE_CHANGED', oldValue, roleTemplate);
        try {
            this.contextSupport.getSupport(this).executeEvent(event);
        } catch (error) {
            this.roleTemplate = oldValue;
            throw error;
        }
    }

    getRoleTemplate() {
        return this.roleTemplate;
    }

    getRoleTarget(role) {
        return this.ui != null && typeof this.ui.resolveRoleTarget === "function"
            ? this.ui.resolveRoleTarget(this, role)
            : null;
    }

    unmountFromDom() {
        return this.ui != null && typeof this.ui.unmountFromDom === "function"
            ? this.ui.unmountFromDom(this) === true
            : false;
    }

    mountToDom(role, index) {
        return this.ui != null && typeof this.ui.mountToDom === "function"
            ? this.ui.mountToDom(this, role, index) === true
            : false;
    }

    isDomMounted() {
        return this.ui != null && typeof this.ui.isDomMounted === "function"
            ? this.ui.isDomMounted(this) === true
            : false;
    }

    addDocumentChangedListener(listener) {
        if (listener == null) {
            return false;
        }
        if (this.documentChangeListeners.has(listener)) {
            return false;
        }
        this.documentChangeListeners.set(listener, listener);
        return true;
    }

    removeDocumentChangedListener(l) {
        return this.documentChangeListeners.delete(l);
    }

    removeFromDocument() {
        if (!this.isDocumentInserted()) {
            return false;
        }
        this.documentInserted = false;
        let event = new DocumentEvent(this, this.getParent(), this);
        for (const [, listener] of this.documentChangeListeners) {
            if (listener != null && typeof listener.remove === "function") {
                listener.remove(event);
            }
        }
        this.refreshUiAvailability();
        return true;
    }

    insertToDocument() {
        if (this.isDocumentInserted()) {
            return false;
        }
        this.documentInserted = true;
        let event = new DocumentEvent(this, this.getParent(), this);
        for (const [, listener] of this.documentChangeListeners) {
            if (listener != null && typeof listener.insert === "function") {
                listener.insert(event);
            }
        }
        this.refreshUiAvailability();
        return true;
    }

    isDocumentInserted() {
        return this.documentInserted === true;
    }

    getHtml() {
        return this.ui.getHtml(this);
    }

    setMenu(menu) {
        if (menu === this) {
            throw new Error('Component ' + menu + " added himself!");
        }

        if (menu === this.menu) {
            return false;
        }

        let oldValue = this.menu;
        this.menu = menu;

        let event = new PropertyEvent(this, 'POPUP_MENU_CHANGED', oldValue, menu);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getMenu() {
        return this.menu;
    }

    transform(initiator) {
        throw new Error("Component.transform(initiator) not implemented.");
    }

    getId() {
        return this.id;
    }

    setId(id) {
        let oldValue = this.id;
        this.id = id;
        if (this.html != null) {
            if (typeof this.html.attr === "function") {
                if (typeof id === "string" && id.length > 0) {
                    this.html.attr("id", id);
                } else if (typeof this.html.removeAttr === "function") {
                    this.html.removeAttr("id");
                }
            } else if (this.html instanceof Element) {
                if (typeof id === "string" && id.length > 0) {
                    this.html.id = id;
                } else {
                    this.html.removeAttribute("id");
                }
            }
        }
        let event = new PropertyEvent(this, this.contextSupport.ID_CHANGED, oldValue, id);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setLocation(x, y) {
        let oldValue = new Point(this.x, this.y);
        this.x = x;
        this.y = y;
        let point = new Point(x, y);
        let event = new PropertyEvent(this, this.contextSupport.LOCATION_CHANGED, oldValue, point);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getLocation() {
        return new Point(this.x, this.y);
    }

    getBounds() {
        this.ui.bounds(this);
        return new Rectangle(this.x, this.y, this.width, this.height);
    }

    setBounds(x, y, width, height) {
        let oldValue = new Rectangle(this.x, this.y, this.width, this.height);
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        let rect = new Rectangle(x, y, width, height);
        let event = new PropertyEvent(this, this.contextSupport.BOUNDS_CHANGED, oldValue, rect);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    addPropertyChangeListener(listener, propName) {
        this.contextSupport.getSupport(this).addPropertyChangeListener(listener, propName);
    }

    removePropertyChangeListener(listener) {
        this.contextSupport.getSupport(this).removePropertyChangeListener(listener);
    }

    setMenuManager(menuManager) {
        let oldValue = this.menuManager;
        this.menuManager = menuManager;
        let event = new PropertyEvent(this, this.contextSupport.MENU_MANAGER_CHANGED, oldValue, menuManager);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getMenuManager() {
        return this.menuManager;
    }

    addComponentChangeListener(listener) {
        if (listener == null) {
            return false;
        }
        if (this.componentListeners.has(listener)) {
            return false;
        }
        this.componentListeners.set(listener, listener);
        return true;
    }

    removeComponentChangeListener(listener) {
        return this.componentListeners.delete(listener);
    }

    setVisible(visible) {
        let normalized = visible === true;
        if (normalized === this.isVisible()) {
            return false;
        }
        this.visible = normalized;
        if (normalized) {
            this.fireComponentVisible();
        } else {
            this.fireComponentHide();
        }
        this.refreshUiAvailability();
        return true;
    }

    isVisible() {
        return this.visible === true;
    }

    isUiAvailable() {
        let parent = this.getParent();
        return this.isDocumentInserted() && this.isVisible()
            && (typeof this.isEnable !== "function" || this.isEnable() !== false)
            && (parent == null || parent.isUiAvailable());
    }

    refreshUiAvailability() {
        let available = this.isUiAvailable();
        if (available === this.lastUiAvailability) {
            return false;
        }
        this.lastUiAvailability = available;
        let event = new ComponentEvent(this, {}, 'UI_AVAILABILITY', available);
        for (let listener of this.componentListeners.values()) {
            if (typeof listener.componentUiAvailabilityChanged === "function") {
                listener.componentUiAvailabilityChanged(event);
            }
        }
        return true;
    }

    fireComponentVisible() {
        let event = new ComponentEvent(this, {}, 'VISIBLE', true);
        let count = 0;
        for (const [, listener] of this.componentListeners) {
            if (listener != null && typeof listener.componentVisible === "function") {
                listener.componentVisible(event);
                count++;
            }
        }
        return count;
    }

    fireComponentHide() {
        let event = new ComponentEvent(this, {}, 'VISIBLE', false);
        let count = 0;
        for (const [, listener] of this.componentListeners) {
            if (listener != null && typeof listener.componentHidden === "function") {
                listener.componentHidden(event);
                count++;
            }
        }
        return count;
    }

    setUI(ui) {
        let oldValue = this.ui;
        this.ui = ui;
        if (oldValue != null) {
            oldValue.uninstallUI(this);
            let event = new PropertyEvent(this, this.contextSupport.UI_UNINSTALLED, null, oldValue);
            this.contextSupport.getSupport(this).executeEvent(event);
        }

        ui.installUI(this);
        let installedEvent = new PropertyEvent(this, this.contextSupport.UI_INSTALLED, null, ui);
        this.contextSupport.getSupport(this).executeEvent(installedEvent);

        let event = new PropertyEvent(this, this.contextSupport.UI_CHANGED, oldValue, ui);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getUI() {
        return this.ui;
    }

    buildFromEnvironment(environment) {
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        if (object != null && typeof object === "object") {
            this.setRuntimeContract(object.runtime);
        }
    }

    toConfig() {
        let env = {
            component: this.getComponentConfigName(),
            role: this.role
        };
        let runtime = this.getRuntimeContractEnvironment();
        if (runtime != null) {
            env.runtime = runtime;
        }
        return env;
    }
}
