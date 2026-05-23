import MenuItem from "./MenuItem";
import PopUpMenu from "./PopUpMenu";
import $ from "../utils/DOMUtils.js";

export default class FleetinglyMenuManager {

    constructor() {
        this.component = null;
        this.menuItems = [];
        this.popupMenus = [];
    }

    setComponent(component) {
        let current = this.component;
        if (current != null) {
            current.setMenuManager(null);
            current.removePropertyChangeListener(this);
            current.removeDocumentChangedListener(this);
            if (typeof current.getModel === 'function') {
                let model = current.getModel();
                if (model != null && typeof model.removeStateChangedListener === 'function') {
                    model.removeStateChangedListener(this);
                }
            }
            this.deleteComponent(current);
        }

        this.menuItems = [];
        this.popupMenus = [];
        this.component = null;
        if (component == null) {
            return;
        }

        this.component = component;
        if (component.isDocumentInserted()) {
            this.insertComponent(component);
        }
        this.component.setMenuManager(this);
        this.component.addPropertyChangeListener(this, 'POPUP_MENU_CHANGED');
        this.component.addPropertyChangeListener(this, 'MODEL_CHANGED');
        if (component instanceof PopUpMenu) {
            this.component.addPropertyChangeListener(this, 'COMPONENT_ADDED');
            this.component.addPropertyChangeListener(this, 'COMPONENT_REMOVED');
        }

        let menu = this.component.getMenu();
        if (menu != null) {
            this.addPopupMenu(menu);
            let model = this.component.getModel();
            if (model != null && typeof model.addStateChangedListener === 'function') {
                model.addStateChangedListener(this);
            }
        }

        this.component.addDocumentChangedListener(this);
    }

    getComponent() {
        return this.component;
    }

    addMenuItem(menuItem) {
        if (this.menuItems.indexOf(menuItem) !== -1) {
            return;
        }
        menuItem.setMenuManager(this);
        menuItem.addPropertyChangeListener(this, 'POPUP_MENU_CHANGED');
        menuItem.addDocumentChangedListener(this);
        if (menuItem.isDocumentInserted()) {
            this.insertMenuItem(menuItem);
        }
        this.menuItems.push(menuItem);
    }

    removeMenuItem(menuItem) {
        let idx = this.menuItems.indexOf(menuItem);
        if (idx === -1) {
            return;
        }
        let item = this.menuItems[idx];
        item.setMenuManager(null);
        item.removePropertyChangeListener(this);
        item.removeDocumentChangedListener(this);
        this.deleteMenuItem(item);
        this.menuItems.splice(idx, 1);
    }

    addPopupMenu(popupMenu) {
        if (this.popupMenus.indexOf(popupMenu) !== -1) {
            return;
        }
        popupMenu.setMenuManager(this);
        popupMenu.addPropertyChangeListener(this, 'COMPONENT_ADDED');
        popupMenu.addPropertyChangeListener(this, 'COMPONENT_REMOVED');
        popupMenu.addDocumentChangedListener(this);
        if (popupMenu.isDocumentInserted()) {
            this.insertPopupMenu(popupMenu);
        }
        this.popupMenus.push(popupMenu);
    }

    removePopupMenu(popupMenu) {
        let idx = this.popupMenus.indexOf(popupMenu);
        if (idx === -1) {
            return;
        }
        let popup = this.popupMenus[idx];
        popup.setMenuManager(null);
        popup.removePropertyChangeListener(this);
        popup.removeDocumentChangedListener(this);
        this.deletePopupMenu(popup);
        this.popupMenus.splice(idx, 1);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'COMPONENT_ADDED') {
            let menuItem = propertyEvent.getNewValue();
            this.addMenuItem(menuItem);
        } else if (name === 'COMPONENT_REMOVED') {
            let menuItem = propertyEvent.getNewValue();
            this.removeMenuItem(menuItem);
        } else if (name === 'POPUP_MENU_CHANGED') {
            let oldMenu = propertyEvent.getOldValue();
            if (oldMenu != null) {
                this.removePopupMenu(oldMenu);
            }
            let newMenu = propertyEvent.getNewValue();
            if (newMenu != null) {
                this.addPopupMenu(newMenu);
            }
        } else if (name === 'MODEL_CHANGED') {
            let oldModel = propertyEvent.getOldValue();
            if (typeof oldModel !== "undefined" && oldModel != null) {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            if (newModel != null) {
                newModel.addStateChangedListener(this);
            }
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
        $("#" + comp.getId()).on('blur', {component: comp, menuManager: this}, this.componentHandler);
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
            if (comp != null && typeof comp.setVisible === 'function') {
                comp.setVisible(false);
            }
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
        $("#" + comp.getId()).on('click', '[data-ym-role="menu-item-root"]',
            {component: this.component, popupMenu: comp, menuManager: this},
            this.popupHandler);
    }

    popupHandler(e) {
        let target = $(e.currentTarget);
        let id = target.attr('id');
        let popupMenu = e.data.popupMenu;
        let comp = popupMenu.getMenuItemById(id);
        if (comp == null) {
            return true;
        }
        if (!comp.isEnable()) {
            return true;
        }

        if (comp.getMenu() != null) {
            return true;
        }

        let component = e.data.component;
        if (component != null && typeof component.setSelected === 'function') {
            component.setSelected(false);
            return true;
        }

        let menuManager = e.data.menuManager;
        if (menuManager != null && menuManager.getComponent() === component) {
            if (component != null && typeof component.setVisible === 'function') {
                component.setVisible(false);
            }
            menuManager.setComponent(null);
        }
        return true;
    }

    deleteComponent(comp, e) {
        $("#" + comp.getId()).off('blur', this.componentHandler);
    }

    deletePopupMenu(comp, e) {
        $("#" + comp.getId()).off('click', '[data-ym-role="menu-item-root"]', this.popupHandler);
    }

    insertMenuItem(comp, e) {

    }

    deleteMenuItem(comp, e) {

    }

    stateChanged(event) {
        if (this.component == null || !this.component.isDocumentInserted()) {
            return;
        }

        let popupMenu = this.component.getMenu();
        if (popupMenu == null) {
            return;
        }

        let htmlElement = document.getElementById(this.component.getId());
        if (htmlElement == null) {
            return;
        }

        let model = event.getSource();
        let rect = htmlElement.getBoundingClientRect();
        popupMenu.setLocation(rect.left, rect.bottom);
        popupMenu.setVisible(model.isSelected());
    }

    isPopupRelatedTarget(target) {
        let node = this.resolveTargetElement(target);
        if (!node || typeof node.closest !== 'function') {
            return false;
        }
        return !!(node.closest('[data-ym-role="menu-item-root"]') || node.closest('[data-ym-role="popup-menu-root"]'));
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
