import ToolUI from "./ToolUI";
import container from '../html/menu-bar-item-container.html';
import {assertRequiredRoles} from "./RoleContract";
import $ from "../../utils/DOMUtils.js";

var ui = null;
export default class MenuBarItemUI extends ToolUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new MenuBarItemUI();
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

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    createHtml(component) {
        this.createHtmlFromTemplate(component, this.getTemplate(component));
        assertRequiredRoles("MenuBarItem", component.html, [
            "menu-bar-item-root",
            "menu-bar-item-title"
        ]);
    }

    renderLabel(component, text) {
        let html = component.getHtml();
        let el = $(html).find('[data-ym-role="menu-bar-item-title"]');
        if (el) el.html(text);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'LABEL_CHANGED') {
            let component = propertyEvent.getSource();
            let text = propertyEvent.getNewValue();
            this.renderLabel(component, text);
        }
    }
}
