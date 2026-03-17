import BasicButtonUI from "./BasicButtonUI";
import container from '../html/icon-button-container.html';
import Model from "../ToolModel";
import {assertRequiredRoles} from "./RoleContract";
import $ from "../../utils/DOMUtils.js";

var ui = null;
export default class IconButtonUI extends BasicButtonUI {

    constructor() {
        super();
    }

    installUI(component) {
        component.addPropertyChangeListener(this);
        super.installUI(component);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    static createUi(component) {
        if (ui == null) {
            ui = new IconButtonUI();
            return ui;
        }
        return ui;
    }

    createModel(component) {
        return new Model();
    }

    getTemplate(component) {
        if (component != null && component.template != null) {
            return component.template;
        }
        return container;
    }

    createHtml(component) {
        this.createHtmlFromTemplate(component, this.getTemplate(component));
        assertRequiredRoles("IconButton", component.html, [
            "icon-button-root"
        ]);
    }

    renderIcon(component, html) {
        $(html).html(component.getIcon());
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'ICON_CHANGED') {
            let item = propertyEvent.getSource();
            let count = item.getComponentCount();
            if (count > 0) {
                return;
            }
            this.renderIcon(item, item.getHtml());
        }
    }
}
