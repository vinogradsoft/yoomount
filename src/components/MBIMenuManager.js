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
        $("#" + component.getID()).on('blur', {component: component, menuBar: this.menuBar}, this.componentHandler);
    }

    componentHandler(domEvent) {
        let relatedTarget = domEvent.relatedTarget;

        if (!relatedTarget || !$(relatedTarget).hasClass('cmln-popup-menu-item')) {
            let model = domEvent.data.menuBar.getSelectedModel();
            model.clearSelection();
        }

        $(this).focus();
    }

    insertPopupMenu(component, domEvent) {
        $("#" + component.getID()).on('click', '.cmln-popup-menu-item',
            {component: this.component, popupMenu: component, menuBar: this.menuBar},
            this.popupHandler);
    }

    popupHandler(domEvent) {
        let target = $(domEvent.currentTarget);

        let id = target.attr('id');
        let popupMenu = domEvent.data.popupMenu;
        let component = popupMenu.getComponent(id);
        let c = domEvent.data.component;

        $("#" + c.getID()).focus();
        if (!component.isEnable()) {
            return true;
        }

        if (component.getMenu() != null) {
            return true;
        }
        let model = domEvent.data.menuBar.getSelectedModel();
        model.clearSelection();
    }

    deleteComponent(component, domEvent) {
        $("#" + component.getID()).off('blur', this.componentHandler);
    }

    deletePopupMenu(component, domEvent) {
        $("#" + component.getID()).off('click', this.popupHandler);
    }
}