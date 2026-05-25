import AbstractPanelUI from "./AbstractPanelUI";
import container from '../../themes/studio/html/menu-bar-container.html';
import MBIMenuManager from "../MBIMenuManager";
import {createRoleTemplate} from "./RoleTemplate";
import $ from "../../utils/DOMUtils.js";

const MENU_BAR_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {},
    defaultRole: null,
    requiredRoles: ['menu-bar-root']
});

var ui = null;
export default class MenuBarUI extends AbstractPanelUI {

    static createUi(component) {
        if (ui == null) {
            ui = new MenuBarUI();
            return ui;
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return MENU_BAR_ROLE_TEMPLATE;
    }

    createHtml(component) {
        super.createHtml(component);
    }

    installDomListeners(component) {
        let hasSelection = typeof component.hasSelection === "function"
            ? component.hasSelection()
            : false;
        this.switchEventHandler(hasSelection, component);
        $('#' + component.getId()).on('click', '[data-ym-role="menu-bar-item-root"]', {menubar: component}, this.clickHandler);
    }

    uninstallDomListeners(component) {
        let selector = '#' + component.getId();
        $(selector).off('click', '[data-ym-role="menu-bar-item-root"]', this.clickHandler);
        $(selector).off('mouseover', '[data-ym-role="menu-bar-item-root"]', this.executeHandle);
    }

    htmlInserted(component) {
        super.htmlInserted(component);
    }

    htmlRemoved(component) {
        super.htmlRemoved(component);
    }

    clickHandler(e) {
        let target = $(e.currentTarget);
        let id = target.attr('id');
        let menubar = e.data.menubar;
        if (typeof menubar.requestToggleItemSelectionById === "function") {
            menubar.requestToggleItemSelectionById(id);
        } else if (typeof menubar.toggleItemSelectionById === "function") {
            menubar.toggleItemSelectionById(id);
        }
    }

    executeHandle(e) {
        let target = $(e.currentTarget);
        let id = target.attr('id');

        let menubar = e.data.menubar;
        if (typeof menubar.requestHoverItemById === "function") {
            menubar.requestHoverItemById(id);
        } else if (typeof menubar.hoverItemById === "function") {
            menubar.hoverItemById(id);
        }
    }

    switchEventHandler(boolHover, menubar) {
        if (!menubar.isDocumentInserted()) {
            return;
        }

        if (boolHover) {
            $('#' + menubar.getId()).on('mouseover', '[data-ym-role="menu-bar-item-root"]', {menubar: menubar}, this.executeHandle);
        } else {
            $('#' + menubar.getId()).off('mouseover', '[data-ym-role="menu-bar-item-root"]', this.executeHandle);
        }
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'COMPONENT_ADDED') {
            let menuBarItem = propertyEvent.getNewValue();
            let menubar = propertyEvent.getSource();

            let menuManager = new MBIMenuManager();
            menuManager.setMenuBar(menubar);
            menuManager.setComponent(menuBarItem);
        } else if (name === 'COMPONENT_REMOVED') {
            let child = propertyEvent.getNewValue();
            let menuManager = child.getMenuManager();
            if (menuManager == null) {
                return;
            }
            menuManager.setMenuBar(null);
            menuManager.setComponent(null);
        }
    }
}
