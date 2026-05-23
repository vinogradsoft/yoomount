import MenuItem from "./MenuItem";
import PopUpMenu from "./PopUpMenu";
import $ from "../utils/DOMUtils.js";

export default class MenuManager {

    constructor() {
        this.menuItems = [];
        this.popupMenus = [];
        this.component = null;
    }

    setComponent(component) {
        let current = this.component;
        if (current != null) {
            let currentMenu = typeof current.getMenu === 'function'
                ? current.getMenu()
                : null;
            if (currentMenu != null) {
                this.removePopupMenu(currentMenu);
            }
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
            this.removeMenuItem(menuItem)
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

    insert(event) {
        let component = event.getChild();

        if (this.component === component) {
            this.insertComponent(component, event);
            return;
        }

        if (component instanceof MenuItem) {
            this.insertMenuItem(component, event);
        } else if (component instanceof PopUpMenu) {
            this.insertPopupMenu(component, event);
        }
    }

    remove(event) {
        let component = event.getChild();
        if (this.component === component) {
            this.deleteComponent(component, event);
            return;
        }

        if (component instanceof MenuItem) {
            this.deleteMenuItem(component, event);
        } else if (component instanceof PopUpMenu) {
            this.deletePopupMenu(component, event);
        }
    }

    stateChanged(event) {
        if (this.component == null || !this.component.isDocumentInserted()) {
            return;
        }

        let model = event.getSource();
        let popupMenu = this.component.getMenu();
        if (popupMenu == null) {
            return;
        }
        let htmlElement = document.getElementById(this.component.getId());
        if (htmlElement == null) {
            return;
        }
        let rect = htmlElement.getBoundingClientRect();

        popupMenu.setLocation(rect.left, rect.bottom);
        popupMenu.setVisible(model.isSelected());
    }

    insertComponent(component, domEvent) {
        $("#" + component.getId()).on('blur', {component: component, menuManager: this}, this.componentHandler);
    }

    componentHandler(domEvent) {
        let menuManager = domEvent.data.menuManager;
        let component = domEvent.data.component;
        let element = this;
        let apply = function (target) {
            if (menuManager.isPopupRelatedTarget(target)) {
                $(element).focus();
                return false;
            }
            if (component != null && typeof component.setSelected === 'function') {
                component.setSelected(false);
            }
            return true;
        };

        if (domEvent.relatedTarget == null) {
            setTimeout(function () {
                apply(document.activeElement);
            }, 0);
            return true;
        }

        return apply(domEvent.relatedTarget);
    }

    insertPopupMenu(component, domEvent) {
        $("#" + component.getId()).on('click', '[data-ym-role="menu-item-root"]',
            {component: this.component, popupMenu: component},
            this.popupHandler);
    }

    popupHandler(domEvent) {
        let target = $(domEvent.currentTarget);
        let id = target.attr('id');
        let popupMenu = domEvent.data.popupMenu;
        let component = popupMenu.getMenuItemById(id);
        if (component == null) {
            return true;
        }
        if (!component.isEnable()) {
            return true;
        }

        if (component.getMenu() != null) {
            return true;
        }

        let rootComponent = domEvent.data.component;
        if (rootComponent != null && typeof rootComponent.setSelected === 'function') {
            rootComponent.setSelected(false);
        }
        return true;
    }

    insertMenuItem(component, domEvent) {

    }

    deleteComponent(component, domEvent) {
        $("#" + component.getId()).off('blur', this.componentHandler);
    }

    deletePopupMenu(component, domEvent) {
        $("#" + component.getId()).off('click', '[data-ym-role="menu-item-root"]', this.popupHandler);
    }

    deleteMenuItem(component, domEvent) {

    }

    isPopupRelatedTarget(target) {
        let node = this.resolveTargetElement(target);
        if (!node || typeof node.closest !== 'function') {
            return false;
        }
        return !!(node.closest('[data-ym-role="menu-item-root"]') || node.closest('[data-ym-role="popup-menu-root"]'));
    }

    isPopupMenuItemTarget(target) {
        let node = this.resolveTargetElement(target);
        if (!node || typeof node.closest !== 'function') {
            return false;
        }
        return !!node.closest('[data-ym-role="menu-item-root"]');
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
