import ContextSupport from "./ContextSupport";
import PropertyEvent from "./event/PropertyEvent";
import ComponentEvent from "./event/ComponentEvent";
import Rectangle from "./utils/Rectangle";
import Point from "./utils/Point";

export default class Component {

    constructor() {
        this.id;
        this.contextSupport = new ContextSupport();
        this.ui;
        this.sender = null;
        this.template = null;
        this.templateVariants = null;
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
        this.insertSpaceSelector = null;
        this.insertSpaceName = null;
        this.menuManager = null;
        this.dndBehavior = null;
        this.dndCoordinator = null;
        this.dndRuntime = null;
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

    setDnDRuntime(dndRuntime) {
        let oldValue = this.dndRuntime;
        this.dndRuntime = dndRuntime || null;
        let event = new PropertyEvent(this, "DND_RUNTIME_CHANGED", oldValue, this.dndRuntime);
        this.contextSupport.getSupport(this).executeEvent(event);
        if (this.isDocumentInserted() && this.ui != null) {
            if (typeof this.ui.detachDnD === "function") {
                this.ui.detachDnD(this);
            }
            if (typeof this.ui.attachDnD === "function") {
                this.ui.attachDnD(this);
            }
        }
        return this.dndRuntime;
    }

    getDnDRuntime() {
        return this.dndRuntime;
    }

    setSender(sender) {
        this.sender = sender || null;
        return this.sender;
    }

    getSender() {
        return this.sender;
    }

    setInsertSpaceSelector(selector) {
        let oldValue = this.insertSpaceSelector;
        this.insertSpaceSelector = selector;
        let event = new PropertyEvent(this, 'INDICATE_INSERT_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setInsertSpaceName(name) {
        this.insertSpaceName = name;
    }

    getInsertSpaceName() {
        return this.insertSpaceName;
    }

    getInsertSpaceSelector() {
        if (this.insertSpaceSelector === null) {
            return this.ui.getDefaultInsertSpaceSelector(this);
        }
        return this.insertSpaceSelector;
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

    setTemplate(template, variant = "root") {
        let normalizedVariant = typeof variant === "string" && variant.length > 0
            ? variant
            : "root";

        if (normalizedVariant === "root") {
            this.template = template != null ? template : null;
            return this.template;
        }

        if (this.templateVariants == null || typeof this.templateVariants !== "object") {
            this.templateVariants = {};
        }

        if (template == null) {
            delete this.templateVariants[normalizedVariant];
            return null;
        }

        this.templateVariants[normalizedVariant] = template;
        return this.templateVariants[normalizedVariant];
    }

    getTemplate(variant = "root") {
        let normalizedVariant = typeof variant === "string" && variant.length > 0
            ? variant
            : "root";

        if (normalizedVariant === "root") {
            return this.template != null ? this.template : null;
        }

        if (this.templateVariants == null || typeof this.templateVariants !== "object") {
            return null;
        }

        return this.templateVariants[normalizedVariant] != null
            ? this.templateVariants[normalizedVariant]
            : null;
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

    setDnDBehavior(behavior = null) {
        this.dndBehavior = behavior != null && typeof behavior === "object" ? behavior : null;
        return this.dndBehavior;
    }

    getDnDBehavior() {
        return this.dndBehavior;
    }

    setDnDCoordinator(coordinator = null) {
        this.dndCoordinator = coordinator != null && typeof coordinator === "object" ? coordinator : null;
        return this.dndCoordinator;
    }

    getDnDCoordinator() {
        return this.dndCoordinator;
    }

    refreshDnDBindings() {
        if (!this.isDocumentInserted() || this.ui == null) {
            return false;
        }

        if (typeof this.ui.detachDnD !== "function" || typeof this.ui.attachDnD !== "function") {
            return false;
        }

        this.ui.detachDnD(this);
        this.ui.attachDnD(this);
        return true;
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

    }

    toConfig() {
        return {
            component: this.constructor.name,
            space: this.getInsertSpaceName() || this.getInsertSpaceSelector()
        };
    }
}
