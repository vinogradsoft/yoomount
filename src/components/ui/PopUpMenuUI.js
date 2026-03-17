import ComponentUI from "./ComponentUI";
import container from '../html/popup-menu-container.html';
import {assertRequiredRoles} from "./RoleContract";
import {setStateFlag} from "./StateContract";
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

    getTemplate(component) {
        if (component != null && component.template != null) {
            return component.template;
        }
        return container;
    }

    createHtml(component) {
        this.createHtmlFromTemplate(component, this.getTemplate(component));
        assertRequiredRoles("PopUpMenu", component.html, [
            "popup-menu-root"
        ]);
    }

    location(point, menu) {
        let html = menu.getHtml();
        $(html).css({
            "left": point.getX() + 'px',
            "top": point.getY() + 'px'
        });
    }

    htmlInserted(component) {
        let el = $('#' + component.getId());
        if (el) {
            el.on('mouseover', '[data-ym-role="menu-item-root"]', {popupMenu: component}, this.executeHandle);
        }
    }

    htmlRemoved(component) {
        $('#' + component.getId()).off('mouseover', this.executeHandle);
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
        let el = $('#' + popupMenu.getId());
        if (el) {
            setStateFlag(el, "open", true);
        }
        popupMenu.insertToDocument();
    }

    componentHidden(event) {
        let popupMenu = event.getSource();
        if (popupMenu.isDocumentInserted()) {
            let selector = '#' + popupMenu.getId();
            popupMenu.html = $(selector).clone();
            setStateFlag(popupMenu.html, "open", false);
            $(selector).remove();
            popupMenu.removeFromDocument();
        }
    }

}
