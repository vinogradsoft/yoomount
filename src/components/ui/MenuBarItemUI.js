import ToolUI from "./ToolUI";
import container from '../../themes/studio/html/menu-bar-item-container.html';
import {createRoleTemplate} from "./RoleTemplate";
import $ from "../../utils/DOMUtils.js";

const MENU_BAR_ITEM_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {},
    defaultRole: null,
    requiredRoles: ['menu-bar-item-root', 'menu-bar-item-title']
});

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

    getBuiltinRoleTemplate() {
        return MENU_BAR_ITEM_ROLE_TEMPLATE;
    }

    transform(component) {
        super.transform(component);
        let root = component.getHtml()?.get();
        if (root == null) {
            return;
        }
        this.renderLabel(component, this.normalizeHtmlContent(component.getLabel()));
        root.tabIndex = component.isEnable() ? 0 : -1;
        root.setAttribute("aria-disabled", String(!component.isEnable()));
        if (component.getMenu() != null) {
            root.setAttribute("aria-haspopup", "menu");
            root.setAttribute("aria-expanded", String(component.isSelected()));
        } else {
            root.removeAttribute("aria-haspopup");
            root.removeAttribute("aria-expanded");
        }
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
