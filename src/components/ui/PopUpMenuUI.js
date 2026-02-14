import ComponentUI from "./ComponentUI";
import container from '../html/popup-menu/popup-menu-container.html';
import $ from "../../utils/DOMUtils.js";

var ui = null;
export default class PopUpMenuUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new PopUpMenuUI();
            return ui;
        }
        return ui;
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
    }

    location(point, menu) {
        let html = menu.getHtml();
        $(html).css({
            "left": point.getX() + 'px',
            "top": point.getY() + 'px'
        });
    }

    htmlInserted(component) {
        let el = $('#' + component.getID());
        if (el) {
            // Use mouseover instead of mouseenter because mouseenter doesn't bubble
            el.on('mouseover', '.cmln-popup-menu-item', {popupMenu: component}, this.executeHandle);
        }
    }

    htmlRemoved(component) {
        $('#' + component.getID()).off('mouseover', this.executeHandle);
    }

    executeHandle(e) {
        let target = $(e.currentTarget);
        let id = target ? target.attr('id') : null;
        let popupMenu = e.data ? e.data.popupMenu : null;
        let idx = popupMenu.getIndexOf(id);
        let comps = popupMenu.getComponents();
        let count = comps.length;

        for (let i = 0; i < count; i++) {
            if (idx === i) {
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

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'LOCATION_CHANGED') {
            let menu = propertyEvent.getSource();
            let point = propertyEvent.getNewValue();
            this.location(point, menu);
        }
    }

    componentVisible(event) {
        let popupMenu = event.getSource();
        let html = popupMenu.getHtml();
        if (html) {
            $(html).appendTo('body');
        }
        let el = $('#' + popupMenu.getID());
        if (el) {
            el.addClass('cmln-show');
        }
        popupMenu.insertToDocument();
    }

    componentHidden(event) {
        let popupMenu = event.getSource();
        if (popupMenu.isDocumentInserted()) {
            let selector = '#' + popupMenu.getID();
            popupMenu.html = $(selector).clone();
            $(selector).remove();
            popupMenu.removeFromDocument();
        }
    }

}

