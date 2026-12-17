import ComponentUI from "./ComponentUI";
import container from '../../themes/studio/html/popup-menu-container.html';
import {createRoleTemplate} from "./RoleTemplate";
import {setStateFlag} from "./StateContract";
import $ from "../../utils/DOMUtils.js";

const POPUP_MENU_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {},
    defaultRole: null,
    requiredRoles: ['popup-menu-root']
});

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

    getBuiltinRoleTemplate() {
        return POPUP_MENU_ROLE_TEMPLATE;
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    createHtml(component) {
        super.createHtml(component);
    }

    rebuildHtml(component) {
        let manager = component.getMenuManager();
        let rebind = component.isDocumentInserted() && manager != null;
        if (rebind) {
            manager.deletePopupMenu(component);
        }
        try {
            return super.rebuildHtml(component);
        } finally {
            if (rebind) {
                manager.insertPopupMenu(component);
            }
        }
    }

    location(point, menu) {
        let html = menu.getHtml();
        $(html).css({
            "left": point.getX() + 'px',
            "top": point.getY() + 'px'
        });
    }

    transform(component) {
        setStateFlag(component.getHtml(), "open", component.isVisible());
        this.location(component.getLocation(), component);
    }

    installDomListeners(component) {
        let el = $('#' + component.getId());
        if (el) {
            el.on('mouseover', '[data-ym-role="menu-item-root"]', {popupMenu: component}, this.executeHandle);
        }
    }

    uninstallDomListeners(component) {
        $('#' + component.getId()).off('mouseover', this.executeHandle);
    }

    htmlInserted(component) {
        super.htmlInserted(component);
    }

    htmlRemoved(component) {
        super.htmlRemoved(component);
    }

    executeHandle(e) {
        let target = $(e.currentTarget);
        let id = target ? target.attr('id') : null;
        let popupMenu = e.data ? e.data.popupMenu : null;
        let comps = popupMenu != null && typeof popupMenu.getMenuItems === "function"
            ? popupMenu.getMenuItems()
            : [];
        let count = comps.length;

        for (let i = 0; i < count; i++) {
            if (comps[i].getId() === id) {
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
