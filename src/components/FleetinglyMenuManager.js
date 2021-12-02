import MenuItem from "./MenuItem";
import PopUpMenu from "./PopUpMenu";
import $ from "jquery";

export default class FleetinglyMenuManager {

    constructor() {
        this.component = null;
    }

    setComponent(component) {
        if (this.component != null) {
            this.component.setMenuManager(null);
            this.component.removePropertyChangeListener(this);
            this.component.removeDocumentChangedListener(this);
            this.deleteComponent(this.component);
        }

        if (component == null) {
            this.component = null;
            delete this.component;
            return;
        }

        this.component = component;
        if (component.isDocumentInserted()) {
            this.insertComponent(component);
        }
        this.component.setMenuManager(this);
        this.component.addPropertyChangeListener(this);

        let menu = this.component.getMenu();
        if (menu != null) {
            let model = this.component.getModel();
            model.addStateChangedListener(this);
        }

        this.component.addDocumentChangedListener(this);
    }

    getComponent() {
        return this.component;
    }

    addMenuItem(menuItem) {

    }

    removeMenuItem(menuItem) {

    }

    addPopupMenu(popupMenu) {

    }

    removePopupMenu(popupMenu) {

    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'COMPONENT_ADDED') {
            let menuItem = propertyEvent.getNewValue();
            menuItem.setMenuManager(this);
        } else if (name === 'COMPONENT_REMOVED') {
            let menuItem = propertyEvent.getNewValue();
            menuItem.setMenuManager(null);
        } else if (name === 'POPUP_MENU_CHANGED') {
            let oldMenu = propertyEvent.getOldValue();
            if (oldMenu != null) {
                oldMenu.setMenuManager(null);
            }
            let newMenu = propertyEvent.getNewValue();
            if (newMenu != null) {
                newMenu.setMenuManager(this);
            }
        } else if (name === 'MODEL_CHANGED') {
            let oldModel = propertyEvent.getOldValue();
            if (typeof oldModel !== "undefined") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            newModel.addStateChangedListener(this);
        }
    }

    insert(e) {
        let component = e.getChild();

        if (this.component === component) {
            this.insertComponent(component, e);
            return;
        }

        if (component instanceof MenuItem) {
            this.addMenuItem(component, e);//TODO: !!!Возможно найдена ошибка меню
        } else if (component instanceof PopUpMenu) {
            this.insertPopupMenu(component, e);
        }
    }

    remove(e) {
        let component = e.getChild();
        if (this.component === component) {
            this.deleteComponent(component, e);
            return;
        }

        if (component instanceof MenuItem) {
            this.removeMenuItem(component, e);//TODO: !!!Возможно найдена ошибка меню
        } else if (component instanceof PopUpMenu) {
            this.deletePopupMenu(component, e);
        }
    }

    insertComponent(comp, e) {
        $("#" + comp.getID()).on('blur', {component: comp, menuManager: this}, this.componentHandler);
    }

    componentHandler(e) {
        let comp = e.data.component;
        let menuManager = e.data.menuManager;
        let orig = e.originalEvent;
        if ($(orig.relatedTarget).hasClass('cmln-popup-menu-item')) {

            $(this).focus();
            return false;
        }
        comp.setVisible(false);
        menuManager.setComponent(null);
    }

    insertPopupMenu(comp, e) {
        var self = this;
        $("#" + comp.getID()).on('click', '.cmln-popup-menu-item',
            {component: this.component, popupMenu: comp},
            function (e) {
                return self.popupHandler;
            });
    }

    popupHandler(e) {
        let target = $(e.currentTarget);
        let id = target.attr('id');
        let popupMenu = e.data.popupMenu;
        let comp = popupMenu.getComponent(id);
        if (!comp.isEnable()) {
            return true;
        }

        if (comp.getMenu() != null) {
            return true;
        }

        e.data.component.setSelected(false);
    }

    deleteComponent(comp, e) {
        $("#" + comp.getID()).off('blur', this.componentHandler);
    }

    deletePopupMenu(comp, e) {
        $("#" + comp.getID()).off('click', this.popupHandler);
    }

}