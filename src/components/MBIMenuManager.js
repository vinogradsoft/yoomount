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
    }

    componentHandler(domEvent) {
        let menuManager = domEvent.data.menuManager;
        let menuBar = domEvent.data.menuBar;
        let element = this;
        let apply = function (target) {
            let menuBarRelated = menuManager.isMenuBarRelatedTarget(target);
            let popupRelated = menuManager.isPopupRelatedTarget(target);

            if (!popupRelated && !menuBarRelated) {
                if (menuBar != null && typeof menuBar.getSelectedModel === 'function') {
                    let model = menuBar.getSelectedModel();
                    if (model != null && typeof model.clearSelection === 'function') {
                        model.clearSelection();
                    }
                }
                return true;
            }

            $(element).focus();
            return false;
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
            {component: this.component, popupMenu: component, menuBar: this.menuBar},
            this.popupHandler);
    }

    popupHandler(domEvent) {
        let target = $(domEvent.currentTarget);

        let id = target.attr('id');
        let popupMenu = domEvent.data.popupMenu;
        let component = popupMenu.getComponent(id);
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
        if (menuBar != null && typeof menuBar.getSelectedModel === 'function') {
            let model = menuBar.getSelectedModel();
            if (model != null && typeof model.clearSelection === 'function') {
                model.clearSelection();
            }
        }
        return true;
    }

    deleteComponent(component, domEvent) {
        $("#" + component.getId()).off('blur', this.componentHandler);
    }

    deletePopupMenu(component, domEvent) {
        $("#" + component.getId()).off('click', '[data-ym-role="menu-item-root"]', this.popupHandler);
    }

    isMenuBarRelatedTarget(target) {
        let node = this.resolveTargetElement(target);
        if (!node || typeof node.closest !== 'function') {
            return false;
        }
        return !!node.closest('[data-ym-role="menu-bar-item-root"]');
    }
}
