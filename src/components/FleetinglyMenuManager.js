import MenuItem from "./MenuItem";
import PopUpMenu from "./PopUpMenu";
import $ from "../utils/DOMUtils.js";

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
            this.addMenuItem(component, e);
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
            this.removeMenuItem(component, e);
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
        let element = this;
        let apply = function (target) {
            if (menuManager.isPopupRelatedTarget(target)) {
                $(element).focus();
                return false;
            }
            if (menuManager.getComponent() !== comp) {
                return true;
            }
            comp.setVisible(false);
            menuManager.setComponent(null);
            return true;
        };

        if (e.relatedTarget == null) {
            setTimeout(function () {
                apply(document.activeElement);
            }, 0);
            return true;
        }

        return apply(e.relatedTarget);
    }

    insertPopupMenu(comp, e) {
        $("#" + comp.getID()).on('click', '.cmln-popup-menu-item',
            {component: this.component, popupMenu: comp},
            this.popupHandler);
    }

    popupHandler(e) {
        let target = $(e.currentTarget);
        let id = target.attr('id');
        let popupMenu = e.data.popupMenu;
        let comp = popupMenu.getComponent(id);
        if (comp == null) {
            return true;
        }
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
        $("#" + comp.getID()).off('click', '.cmln-popup-menu-item', this.popupHandler);
    }

    isPopupRelatedTarget(target) {
        let node = this.resolveTargetElement(target);
        if (!node || typeof node.closest !== 'function') {
            return false;
        }
        return !!(node.closest('.cmln-popup-menu-item') || node.closest('.cmln-popup-menu'));
    }

    resolveTargetElement(target) {
        if (!target) {
            return null;
        }
        if (target instanceof Element) {
            return target;
        }
        if (target.parentElement instanceof Element) {
            return target.parentElement;
        }
        return null;
    }

}
