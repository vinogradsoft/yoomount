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
        this.x;
        this.y;
        this.width;
        this.height;
        this.documentChangeListeners = new Map();
        this.documentInserted = false;
        this.html;
        this.menu = null;
        this.visible = true;
        this.componentListeners = new Map();
        this.indicateInsert = null;
        this.menuManager = null;
    }

    setBus(bus) {
        let oldValue = this.bus;
        this.bus = bus;
        let evt = new PropertyEvent(this, 'BUS_CHANGED', oldValue, bus);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getBus() {
        return this.bus;
    }

    setIndicateInsert(indicate) {
        let oldValue = this.indicateInsert;
        this.indicateInsert = indicate;
        let evt = new PropertyEvent(this, 'INDICATE_INSERT_CHANGED', oldValue, indicate);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getIndicateInsert() {
        if (this.indicateInsert === null) {
            return this.ui.getDefaltIndicateInsert(this);
        }
        return this.indicateInsert;
    }

    addDocumentChangedListener(l) {
        this.documentChangeListeners.set(l, l);
    }

    removeDocumentChangedListener(l) {
        this.documentChangeListeners.delete(l);
    }

    fireInsertHtmlToDocument(e) {
        for (let [key, listener] of this.documentChangeListeners) {
            listener.insert(e);
        }
    }

    fireRemoveHtmlFromDocument(e) {
        for (let [key, listener] of this.documentChangeListeners) {
            listener.remove(e);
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

    setHtml(html) {
        let oldValue = this.html;
        this.html = html;
        let evt = new PropertyEvent(this, this.contextSupport.HTML_CHANGED, oldValue, html);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    isHtmlEmpty() {
        return typeof this.html === "undefined";
    }

    setMenu(menu) {
        if (menu === this) {
            throw new Error('Component ' + menu + " added himself!");
        }

        if (menu === this.menu) {
            throw new Error(menu + " - This menu is now installed!");
        }

        let oldValue = this.menu;
        this.menu = menu;

        let evt = new PropertyEvent(this, 'POPUP_MENU_CHANGED', oldValue, menu);
        this.contextSupport.getSupport(this).executEvent(evt);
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

    getID() {
        return this.id;
    }

    setID(id) {
        let oldValue = this.id;
        this.id = id;
        let evt = new PropertyEvent(this, this.contextSupport.ID_CHANGED, oldValue, id);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    setLocation(x, y) {
        let oldValue = new Point(this.x, this.y);
        this.x = x;
        this.y = y;
        let point = new Point(x, y);
        let evt = new PropertyEvent(this, this.contextSupport.LOCATION_CHANGED, oldValue, point);
        this.contextSupport.getSupport(this).executEvent(evt);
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
        let evt = new PropertyEvent(this, this.contextSupport.BOUNDS_CHANGED, oldValue, rect);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    addPropertyChengeListener(l, propName) {
        this.contextSupport.getSupport(this).addPropertyChengeListener(l, propName);
    }

    removePropertyChengeListener(l) {
        this.contextSupport.getSupport(this).removePropertyChengeListener(l);
    }

    setMenuManager(menuManager) {
        let oldValue = this.menuManager;
        this.menuManager = menuManager;
        let evt = new PropertyEvent(this, this.contextSupport.MENU_MANAGER_CHANGED, oldValue, menuManager);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getMenuManager() {
        return this.menuManager;
    }

    addComponentChengeListener(listener) {
        this.componentListeners.set(listener, listener);
    }

    removeComponentChengeListener(listener) {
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
            this.fireComponentHiden();
        }
    }

    isVisible() {
        return this.visible;
    }

    fireComponentVisible() {
        let e = new ComponentEvent(this, {}, 'VISIBLE', true);
        for (let [key, listener] of this.componentListeners) {
            listener.componentVisible(e);
        }
    }

    fireComponentHiden() {
        let e = new ComponentEvent(this, {}, 'VISIBLE', false);
        for (let [key, listener] of this.componentListeners) {
            listener.componentHiden(e);
        }
    }

    setUI(ui) {
        let oldValue = this.ui;
        this.ui = ui;
        if (oldValue != null) {
            this.uninstallUI(oldValue);
        }

        this.installUI(ui);
        let evt = new PropertyEvent(this, this.contextSupport.UI_CHANGED, oldValue, ui);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getUI() {
        return this.ui;
    }

    installUI(ui) {
        ui.installUI(this);
        let evt = new PropertyEvent(this, this.contextSupport.UI_INSTALLED, null, ui);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    uninstallUI(ui) {
        if (typeof ui === "undefined") {
            return;
        }
        ui.uninstallUI(this);
        let evt = new PropertyEvent(this, this.contextSupport.UI_UNINSTALLED, null, ui);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    buildOf(environment) {

    }

    toEnvironment() {

    }
}
