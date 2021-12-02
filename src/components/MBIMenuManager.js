import MenuManager from "./MenuManager"
import $ from "jquery";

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
        console.log('comp', component);
        $("#" + component.getID()).on('blur', {component: component, menuBar: this.menuBar}, this.componentHandler);
    }

    componentHandler(domEvent) {
        let component = domEvent.data.component;
        let originalEvent = domEvent.originalEvent;
        // TODO:  клик
        //comp.isSelected() && $(orig.relatedTarget).hasClass('cmln-popup-menu-item')
        if (component.isSelected() && !$(originalEvent.relatedTarget).hasClass('cmln-popup-menu-item')) {
            let model = domEvent.data.menuBar.getSelectedModel();
            model.clearSelection();
//TODO: нужно произвести клик
        }
        console.log('orig.relatedTarget', originalEvent.relatedTarget);
        console.log('comp.isSelected()', component.isSelected());
        $(this).focus();
    }

    insertPopupMenu(component, domEvent) {
        $("#" + component.getID()).on('click', '.cmln-popup-menu-item',
            {component: this.component, popupMenu: component, menuBar: this.menuBar},
            this.popupHandler);
    }

    popupHandler(domEvent) {
        let target = $(domEvent.currentTarget);
        console.log('domEvent.currentTarget', domEvent.currentTarget);
        let id = target.attr('id');
        let popupMenu = domEvent.data.popupMenu;
        let component = popupMenu.getComponent(id);
        let c = domEvent.data.component;
        console.log('model10', model);
        console.log('model10', model);
        $("#" + c.getID()).focus();
        if (!component.isEnable()) {
            return true;
        }
        console.log('model1', model);
        console.log('model1', model);
        if (component.getMenu() != null) {
            return true;
        }
        let model = domEvent.data.menuBar.getSelectedModel();
        model.clearSelection();
        console.log('model', model);
        console.log('model', model);
    }

    deleteComponent(component, domEvent) {
        $("#" + component.getID()).off('blur', this.componentHandler);
    }

    deletePopupMenu(component, domEvent) {
        $("#" + component.getID()).off('click', this.popupHandler);
    }
}