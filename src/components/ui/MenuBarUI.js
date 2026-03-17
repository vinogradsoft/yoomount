import AbstractPanelUI from "./AbstractPanelUI";
import container from '../html/menu-bar-container.html';
import MBIMenuManager from "../MBIMenuManager";
import {assertRequiredRoles} from "./RoleContract";
import $ from "../../utils/DOMUtils.js";

var ui = null;
export default class MenuBarUI extends AbstractPanelUI {

    static createUi(component) {
        if (ui == null) {
            ui = new MenuBarUI();
            return ui;
        }
        return ui;
    }
    getTemplate(component) {
        if (component != null && component.template != null) {
            return component.template;
        }
        return container;
    }
    createHtml(component) {
        this.createHtmlFromTemplate(component, this.getTemplate(component));
        assertRequiredRoles("MenuBar", component.html, [
            "menu-bar-root"
        ]);
    }

    htmlInserted(component) {
        let hasSelection = typeof component.hasSelection === "function"
            ? component.hasSelection()
            : false;
        this.switchEventHandler(hasSelection, component);
        $('#' + component.getId()).on('click', '[data-ym-role="menu-bar-item-root"]', {menubar: component}, this.clickHandler);
    }

    htmlRemoved(component) {
        let selector = '#' + component.getId();
        $(selector).off('click', '[data-ym-role="menu-bar-item-root"]', this.clickHandler);
        $(selector).off('mouseover', '[data-ym-role="menu-bar-item-root"]', this.executeHandle);
    }

    clickHandler(e) {
        let target = $(e.currentTarget);
        let id = target.attr('id');
        let menubar = e.data.menubar;
        if (typeof menubar.toggleItemSelectionById === "function") {
            menubar.toggleItemSelectionById(id);
        }
    }

    executeHandle(e) {
        let target = $(e.currentTarget);
        let id = target.attr('id');

        let menubar = e.data.menubar;
        if (typeof menubar.hoverItemById === "function") {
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
