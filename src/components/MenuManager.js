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
            this.closeMenu();
            let currentMenu = typeof current.getMenu === 'function'
                ? current.getMenu()
                : null;
            if (currentMenu != null) {
                this.removePopupMenu(currentMenu);
            }
            current.setMenuManager(null);
            current.removePropertyChangeListener(this);
            current.removeDocumentChangedListener(this);
            current.removeComponentChangeListener(this);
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
        this.component.addComponentChangeListener(this);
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
        menuItem.addComponentChangeListener(this);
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
        this.menuItems.splice(idx, 1);
        item.setMenuManager(null);
        item.removePropertyChangeListener(this);
        item.removeDocumentChangedListener(this);
        item.removeComponentChangeListener(this);
        this.deleteMenuItem(item);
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
        popup.setVisible(false);
        this.popupMenus.splice(idx, 1);
        popup.setMenuManager(null);
        popup.removePropertyChangeListener(this);
        popup.removeDocumentChangedListener(this);
        this.deletePopupMenu(popup);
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
            this.closeMenu();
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
        if (!this.component.isUiAvailable()) {
            this.closeMenu();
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

    componentUiAvailabilityChanged(event) {
        if (event.getValue()) {
            return;
        }
        let owner = event.getSource();
        if (owner === this.component) {
            this.closeMenu();
        } else {
            owner.setShowMenu(false);
            owner.setSelected(false);
        }
    }

    insertComponent(component, domEvent) {
        $("#" + component.getId()).on('blur', {component: component, menuManager: this}, this.componentHandler);
        this.installKeyboardListeners(component);
    }

    componentHandler(domEvent) {
        let menuManager = domEvent.data.menuManager;
        menuManager.handleFocusChange(domEvent);
    }

    insertPopupMenu(component, domEvent) {
        this.installKeyboardListeners(component);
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
        this.uninstallKeyboardListeners(component);
    }

    deletePopupMenu(component, domEvent) {
        $("#" + component.getId()).off('click', '[data-ym-role="menu-item-root"]', this.popupHandler);
        this.uninstallKeyboardListeners(component);
    }

    deleteMenuItem(component, domEvent) {

    }

    installKeyboardListeners(component) {
        this.uninstallKeyboardListeners(component);
        let root = $("#" + component.getId());
        root.on('keydown', {menuManager: this}, this.keyboardHandler);
        root.on('focusout', {menuManager: this}, this.componentHandler);
    }

    uninstallKeyboardListeners(component) {
        let root = $("#" + component.getId());
        root.off('keydown', this.keyboardHandler);
        root.off('focusout', this.componentHandler);
    }

    handleFocusChange(event) {
        let component = this.component;
        let apply = (target) => {
            if (this.component !== component || component == null || !component.isDocumentInserted()) {
                return;
            }
            let root = document.getElementById(component.getId());
            if (root?.contains(target) || this.isPopupRelatedTarget(target)
                || (this.menuBar != null && this.isMenuBarRelatedTarget(target))) {
                return;
            }
            this.closeMenu();
        };
        if (event.relatedTarget == null) {
            setTimeout(() => apply(document.activeElement), 0);
        } else {
            apply(event.relatedTarget);
        }
    }

    closeMenu(restoreFocus = false) {
        if (this.menuBar != null && this.component?.isSelected()) {
            this.menuBar.clearSelection();
        } else {
            this.component?.setSelected(false);
        }
        for (let popup of [...this.popupMenus]) {
            popup.setVisible(false);
        }
        if (restoreFocus) {
            document.getElementById(this.component?.getId())?.focus();
        }
    }

    getNavigableItems(menu) {
        return menu.getMenuItems().filter((item) => item.isEnable() && item.isVisible());
    }

    focusMenuItem(menu, index) {
        let items = this.getNavigableItems(menu);
        if (items.length === 0) {
            return;
        }
        let item = items[(index + items.length) % items.length];
        for (let sibling of menu.getMenuItems()) {
            sibling.setSelected(sibling === item);
            if (sibling !== item) {
                sibling.setShowMenu(false);
            }
        }
        document.getElementById(item.getId())?.focus();
    }

    openMenu(last = false) {
        if (!this.component.isUiAvailable()) {
            return;
        }
        if (!this.component.isSelected()) {
            if (this.menuBar != null) {
                this.menuBar.requestToggleItemSelectionById(this.component.getId());
            } else {
                this.component.setSelected(true);
            }
        }
        let menu = this.component.getMenu();
        if (menu != null) {
            this.focusMenuItem(menu, last ? -1 : 0);
        }
    }

    focusRootMenu(offset, absolute = false) {
        if (this.menuBar == null) {
            return;
        }
        let items = this.menuBar.getMenuBarItems().filter((item) => item.isEnable() && item.isVisible());
        if (items.length === 0) {
            return;
        }
        let index = (absolute ? 0 : items.indexOf(this.component)) + offset;
        let next = items[(index + items.length) % items.length];
        let open = this.menuBar.hasSelection();
        document.getElementById(next.getId())?.focus();
        if (open) {
            next.getMenuManager().openMenu();
        }
    }

    keyboardHandler(event) {
        event.data.menuManager.handleKeyboardEvent(event);
    }

    handleKeyboardEvent(event) {
        let element = this.resolveTargetElement(event.target);
        let ownerRoot = document.getElementById(this.component?.getId());
        let item = this.menuItems.find((candidate) => candidate.getId() === element?.id);
        if (element !== ownerRoot && item == null) {
            return; // Embedded inputs keep their own keyboard behavior.
        }
        if (event.key === "Tab") {
            this.closeMenu(item != null);
            return;
        }
        let menu = item != null ? this.popupMenus.find((popup) => popup.getMenuItems().includes(item)) : null;
        let parentItem = menu != null ? this.menuItems.find((candidate) => candidate.getMenu() === menu) : null;
        let handled = true;
        if (event.key === "Escape") {
            if (parentItem != null) {
                menu.setVisible(false);
                document.getElementById(parentItem.getId())?.focus();
            } else if (this.component.isSelected()) {
                this.closeMenu(true);
            } else {
                handled = false;
            }
        } else if (item == null) {
            if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key)) {
                this.openMenu(event.key === "ArrowUp");
            } else if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key) && this.menuBar != null) {
                this.focusRootMenu(event.key === "Home" ? 0 : ["ArrowLeft", "End"].includes(event.key) ? -1 : 1,
                    ["Home", "End"].includes(event.key));
            } else {
                handled = false;
            }
        } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
            let items = this.getNavigableItems(menu);
            let index = event.key === "Home" ? 0 : event.key === "End" ? -1
                : items.indexOf(item) + (event.key === "ArrowUp" ? -1 : 1);
            this.focusMenuItem(menu, index);
        } else if (["Enter", " ", "ArrowRight"].includes(event.key)) {
            if (item.isEnable() && item.getMenu() != null) {
                item.setShowMenu(true);
                this.focusMenuItem(item.getMenu(), 0);
            } else if (event.key === "ArrowRight") {
                this.focusRootMenu(1);
            } else if (item.isEnable()) {
                element.click();
                this.closeMenu();
                if (document.activeElement === document.body || document.activeElement === element) {
                    ownerRoot?.focus();
                }
            }
        } else if (event.key === "ArrowLeft") {
            if (parentItem != null) {
                menu.setVisible(false);
                document.getElementById(parentItem.getId())?.focus();
            } else if (this.menuBar != null) {
                this.focusRootMenu(-1);
            } else {
                this.closeMenu(true);
            }
        } else {
            handled = false;
        }
        if (handled) {
            event.preventDefault();
            event.stopPropagation();
        }
    }

    isPopupRelatedTarget(target) {
        let node = this.resolveTargetElement(target);
        if (!node || typeof node.closest !== 'function') {
            return false;
        }
        return this.popupMenus.some((menu) => document.getElementById(menu.getId())?.contains(node));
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
