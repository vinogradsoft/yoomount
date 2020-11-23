import ComponentUI from "./ComponentUI";
import container from '../html/popup-menu/popup-menu-container.html';
import MenuItem from "../MenuItem";
import $ from "jquery";

var ui = null;
export default class PopUpMenuUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(comp) {
        if (ui == null) {
            ui = new PopUpMenuUI();
            return ui;
        }
        return ui;
    }

    installListeners(comp) {
        comp.addPropertyChengeListener(this);
    }

    uninstallListeners(comp) {
        comp.removePropertyChengeListener(this);
    }

    createHtml(comp) {
        comp.html = $(container).attr('id', comp.getID());
    }

    location(point, menu) {
        let html = menu.getHtml();
        $(html).css({"left": point.getX() + 'px',
            "top": point.getY() + 'px'});
    }

    htmlInserted(component) {
        $('#' + component.getID()).on('mouseenter', '.cmln-popup-menu-item', {popupMenu: component}, this.executeHandle);
    }

    htmlRemoved(component) {
        $('#' + component.getID()).off('mouseenter', this.executeHandle);
    }

    executeHandle(e) {
        let terget = $(e.currentTarget);
        let id = terget.attr('id');
        
        let popupMenu = e.data.popupMenu;
        let idx = popupMenu.getIndexOf(id);
        let comps = popupMenu.getComponents();
        let count = comps.length;

        for (let i = 0; i < count; i++) {
            if (idx == i) {
                if (comps[i].getMenu() != null) {
                    comps[i].setShowMenu(true);
                    comps[i].setSelected(true);
                }
            } else {
                comps[i].setShowMenu(false);
                comps[i].setSelected(false);
            }
        }
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name == 'LOCATION_CHANGED') {
            let menu = proppertyEvent.getSource();
            let point = proppertyEvent.getNewValue();
            this.location(point, menu);
        } 
    }

    componentVisible(e) {
        let popupMenu = e.getSource();
        let html = popupMenu.getHtml();
        $(html).appendTo('body');
        $('#' + popupMenu.getID()).addClass('cmln-show');
        popupMenu.insertToDocument();
    }

    componentHiden(e) {
        let popupMenu = e.getSource();
        if (popupMenu.isDocumentInserted()) {
            popupMenu.html = $('#' + popupMenu.getID()).clone();
            $('#' + popupMenu.getID()).remove();
            popupMenu.removeFromDocument();
        }
    }

}

