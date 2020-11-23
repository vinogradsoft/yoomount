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

    insertComponent(comp, e) {
        console.log('comp', comp);
        $("#" + comp.getID()).on('blur', {component: comp, menuBar: this.menuBar}, this.componentHandler);
    }

    componentHandler(e) {
        let comp = e.data.component;
        let orig = e.originalEvent;
        if (comp.isSelected() && !$(orig.relatedTarget).hasClass('cmln-popup-menu-item')) {
            let model = e.data.menuBar.getSelectedModel();
            model.clearSelection();
            $(this).focus();
            console.log('orig.relatedTarget1', orig.relatedTarget);
            console.log('comp.isSelected()1', comp.isSelected());
        }
        console.log('orig.relatedTarget', orig.relatedTarget);
        console.log('comp.isSelected()', comp.isSelected());
//$(this).focus();
    }

    insertPopupMenu(comp, e) {
        $("#" + comp.getID()).on('click', '.cmln-popup-menu-item',
                {component: this.component, popupMenu: comp, menuBar: this.menuBar},
                this.popupHandler);
    }

    popupHandler(e) {
        let terget = $(e.currentTarget);
        console.log('e.currentTarget', e.currentTarget);
        let id = terget.attr('id');
        let popupMenu = e.data.popupMenu;
        let comp = popupMenu.getComponent(id);
        let c = e.data.component;
        console.log('model10', model);
        console.log('model10', model);
        $("#" + c.getID()).focus();
        if (!comp.isEnable()) {
            return true;
        }
        console.log('model1', model);
        console.log('model1', model);
        if (comp.getMenu() != null) {
            return true;
        }
        let model = e.data.menuBar.getSelectedModel();
        model.clearSelection();
        console.log('model', model);
        console.log('model', model);
    }

    deleteComponent(comp, e) {
        $("#" + comp.getID()).off('blur', this.componentHandler);
    }

    deletePopupMenu(comp, e) {
        $("#" + comp.getID()).off('click', this.popupHandler);
    }
}