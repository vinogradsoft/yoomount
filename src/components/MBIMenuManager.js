import MenuManager from "./MenuManager"
import $ from "../utils/DOMUtils.js";

export default class MBIMenuManager extends MenuManager {

    constructor() {
        super();
        this.menuBar = null;
    }

    setMenuBar(menuBar) {
        this.menuBar = menuBar;
    }

    getMenuBar() {
        return this.menuBar;
    }

    insertComponent(component, domEvent) {
        $("#" + component.getId()).on('blur', {component: component, menuBar: this.menuBar, menuManager: this}, this.componentHandler);
        this.installKeyboardListeners(component);
    }

    componentHandler(domEvent) {
        let menuManager = domEvent.data.menuManager;
        menuManager.handleFocusChange(domEvent);
    }

    insertPopupMenu(component, domEvent) {
        this.installKeyboardListeners(component);
        $("#" + component.getId()).on('click', '[data-ym-role="menu-item-root"]',
            {component: this.component, popupMenu: component, menuBar: this.menuBar},
            this.popupHandler);
    }

    popupHandler(domEvent) {
        let target = $(domEvent.currentTarget);

        let id = target.attr('id');
        let popupMenu = domEvent.data.popupMenu;
        let component = popupMenu.getMenuItemById(id);
        let c = domEvent.data.component;
        if (c != null) {
            $("#" + c.getId()).focus();
        }
        if (component == null) {
            return true;
        }

        if (!component.isEnable()) {
            return true;
        }

        if (component.getMenu() != null) {
            return true;
        }
        let menuBar = domEvent.data.menuBar;
        if (menuBar != null && typeof menuBar.clearSelection === 'function') {
            menuBar.clearSelection();
        }
        return true;
    }

    deleteComponent(component, domEvent) {
        $("#" + component.getId()).off('blur', this.componentHandler);
        this.uninstallKeyboardListeners(component);
    }

    deletePopupMenu(component, domEvent) {
        $("#" + component.getId()).off('click', '[data-ym-role="menu-item-root"]', this.popupHandler);
        this.uninstallKeyboardListeners(component);
    }

    isMenuBarRelatedTarget(target) {
        let node = this.resolveTargetElement(target);
        if (!node || typeof node.closest !== 'function') {
            return false;
        }
        return this.menuBar != null && document.getElementById(this.menuBar.getId())?.contains(node) === true;
    }
}
