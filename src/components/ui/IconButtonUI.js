import BasicButtonUI from "./BasicButtonUI";
import container from '../html/icon-button-container.html';
import Model from "../ToolModel";
import {createRoleTemplate} from "./RoleTemplate";
import $ from "../../utils/DOMUtils.js";

const ICON_BUTTON_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {},
    defaultRole: null,
    requiredRoles: ['icon-button-root']
});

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

    getBuiltinRoleTemplate() {
        return ICON_BUTTON_ROLE_TEMPLATE;
    }

    createModel(component) {
        return new Model();
    }

    createHtml(component) {
        super.createHtml(component);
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
