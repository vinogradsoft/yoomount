import ContextSupport from "./ContextSupport";
import PropertyEvent from "./event/PropertyEvent";
import ComponentEvent from "./event/ComponentEvent";
import Rectangle from "./utils/Rectangle";
import Point from "./utils/Point";
import {
    cloneRuntimeContractValue,
    normalizeRuntimeCapabilityDeclarations,
    normalizeRuntimeTransportDescriptors
} from "../bus/RuntimePluginContract";

export default class Component {

    constructor() {
        this.id;
        this.contextSupport = new ContextSupport();
        this.ui;
        this.sender = null;
        this.template = null;
        this.x;
        this.y;
        this.width;
        this.height;
        this.documentChangeListeners = new Map();
        this.documentInserted = false;
        this.html;
        this.menu = null;
        this.visible = true;
        this.stateAccept = false;
        this.stateSubscribe = false;
        this.componentListeners = new Map();
        this.role = null;
        this.roleTemplate = null;
        this.menuManager = null;
        this.name = 'Component';
        this.draggableProgram = null;
        this.runtimePluginId = null;
        this.runtimeInstanceName = null;
        this.runtimeRoom = null;
        this.runtimeTransportDescriptors = null;
        this.runtimeCapabilityDeclarations = null;
        this.componentConfigName = null;
    }

    getDraggableProgram() {
        return this.ui.getDraggableProgram(this);
    }

    setDraggableProgram(draggableProgram) {
        let oldValue = this.draggableProgram;
        this.draggableProgram = draggableProgram;
        let event = new PropertyEvent(this, 'COMPONENT_DRAGGABLE_PROGRAM_CHANGED', oldValue, draggableProgram);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getName() {
        return this.name;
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

    setRuntimeInstanceName(instanceName) {
        this.runtimeInstanceName = typeof instanceName === "string" && instanceName.length > 0
            ? instanceName
            : null;
        return this.runtimeInstanceName;
    }

    getRuntimeInstanceName() {
        return this.runtimeInstanceName;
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

        if (Object.prototype.hasOwnProperty.call(identity, "pluginId")) {
            this.setRuntimePluginId(identity.pluginId);
        }
        if (Object.prototype.hasOwnProperty.call(identity, "instanceName")) {
            this.setRuntimeInstanceName(identity.instanceName);
        }
        if (Object.prototype.hasOwnProperty.call(identity, "instanceId")) {
            this.setRuntimeInstanceName(identity.instanceId);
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
            instanceName: this.getRuntimeInstanceName(),
            room: this.getRuntimeRoom()
        };
    }

    getRuntimeIdentityEnvironment() {
        let runtime = this.getRuntimeIdentity();
        let env = {};
        if (runtime.pluginId != null) {
            env.pluginId = runtime.pluginId;
        }
        if (runtime.instanceName != null) {
            env.instanceName = runtime.instanceName;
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

    containsPoint(x, y) {
        let rect = this.html.get().getBoundingClientRect();
        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    }

    setBus(bus) {
        let oldValue = this.bus;
        this.bus = bus;
        let event = new PropertyEvent(this, 'BUS_CHANGED', oldValue, bus);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getBus() {
        return this.bus;
    }

    setSender(sender) {
        this.sender = sender || null;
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

    unmountFromDom() {
        this.ui.unmountFromDom(this);
    }

    mountToDom(role, index) {
        this.ui.mountToDom(this, role, index);
    }

    isDomMounted() {
        return this.ui.isDomMounted(this);
    }

    addDocumentChangedListener(listener) {
        this.documentChangeListeners.set(listener, listener);
    }

    removeDocumentChangedListener(l) {
        this.documentChangeListeners.delete(l);
    }

    fireInsertHtmlToDocument(event) {
        for (let [key, listener] of this.documentChangeListeners) {
            listener.insert(event);
        }
    }

    fireRemoveHtmlFromDocument(event) {
        for (let [key, listener] of this.documentChangeListeners) {
            listener.remove(event);
        }
    }

    removeFromDocument() {

    }

    insertToDocument() {

    }

    isDocumentInserted() {
        return this.documentInserted;
    }

    setDocumentInserted(inserted) {
        this.documentInserted = inserted;
    }

    getHtml() {
        return this.ui.getHtml(this);
    }

    setTemplate(template) {
        this.template = template;
        //TODO: this.contextSupport.getSupport(this).executeEvent(event);
    }

    getTemplate() {
        if (this.ui != null && typeof this.ui.getTemplate === "function") {
            return this.ui.getTemplate(this);
        }
        return this.template;
    }

    setHtml(html) {
        let oldValue = this.html;
        this.html = html;
        let event = new PropertyEvent(this, this.contextSupport.HTML_CHANGED, oldValue, html);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    isHtmlEmpty() {
        return typeof this.html === "undefined";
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

    getContextSupport() {
        return this.contextSupport;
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

    addComponentChangeListener(listener) {
        this.componentListeners.set(listener, listener);
    }

    removeComponentChangeListener(listener) {
        this.componentListeners.delete(listener);
    }

    setVisible(visible) {
        if (visible === this.isVisible()) {
            return;
        }
        this.visible = visible;
        if (visible) {
            this.fireComponentVisible();
        } else {
            this.fireComponentHide();
        }
    }

    isVisible() {
        return this.visible;
    }

    fireComponentVisible() {
        let event = new ComponentEvent(this, {}, 'VISIBLE', true);
        for (let [key, listener] of this.componentListeners) {
            listener.componentVisible(event);
        }
    }

    fireComponentHide() {
        let event = new ComponentEvent(this, {}, 'VISIBLE', false);
        for (let [key, listener] of this.componentListeners) {
            listener.componentHidden(event);
        }
    }

    setUI(ui) {
        let oldValue = this.ui;
        this.ui = ui;
        if (oldValue != null) {
            this.uninstallUI(oldValue);
        }

        this.installUI(ui);
        let event = new PropertyEvent(this, this.contextSupport.UI_CHANGED, oldValue, ui);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getUI() {
        return this.ui;
    }

    installUI(ui) {
        ui.installUI(this);
        let event = new PropertyEvent(this, this.contextSupport.UI_INSTALLED, null, ui);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    uninstallUI(ui) {
        if (typeof ui === "undefined") {
            return;
        }
        ui.uninstallUI(this);
        let event = new PropertyEvent(this, this.contextSupport.UI_UNINSTALLED, null, ui);
        this.contextSupport.getSupport(this).executeEvent(event);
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
