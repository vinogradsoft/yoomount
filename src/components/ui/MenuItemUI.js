import ToolUI from "./ToolUI";
import container from '../../themes/studio/html/menu-item-container.html';
import Model from "../MenuItemModel";
import ActionEvent from "../event/ActionEvent";
import {createRoleTemplate} from "./RoleTemplate";
import {setStateFlag} from "./StateContract";
import $ from "../../utils/DOMUtils.js";

const MENU_ITEM_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        icon:  '[data-ym-role="menu-item-icon"]',
        label: '[data-ym-role="menu-item-title"]',
        info:  '[data-ym-role="menu-item-info"]'
    },
    defaultRole: 'label',
    requiredRoles: ['menu-item-root', 'menu-item-icon', 'menu-item-title', 'menu-item-info']
});

var ui = null;
const MENU_ITEM_ARROW_MARKUP = '<span aria-hidden="true">›</span>';

export default class MenuItemUI extends ToolUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new MenuItemUI();
            return ui;
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return MENU_ITEM_ROLE_TEMPLATE;
    }

    installUI(component) {
        component.addPropertyChangeListener(this);
        super.installUI(component);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    createHtml(component) {
        super.createHtml(component);
    }

    createModel(component) {
        return new Model();
    }

    transform(component) {
        let model = component.getModel();
        let html = component.getHtml();
        if (!model) {
            return;
        }
        if (!component.hasCustomContent()) {
            this.renderLabel(component, html);
            this.renderIcon(component, html);
            if (component.getMenu() != null) {
                this.renderArrow(html);
            } else {
                this.renderLabelInfo(component, html);
            }
        }
        let enabled = model.isEnabled();
        html?.get()?.setAttribute("aria-disabled", String(!enabled));

        if (enabled) {
            setStateFlag(html, "disabled", false);
        } else {
            setStateFlag(html, "disabled", true);
            setStateFlag(html, "selected", false);
        }

        let selected = model.isSelected();

        if (selected && enabled) {
            setStateFlag(html, "selected", true);
        } else {
            setStateFlag(html, "selected", false);
        }

    }

    renderArrow(html) {
        let el = $(html).find('[data-ym-role="menu-item-info"]');
        if (el) el.html(MENU_ITEM_ARROW_MARKUP);
    }

    renderLabelInfo(component, html) {
        let el = $(html).find('[data-ym-role="menu-item-info"]');
        if (el) el.html(this.normalizeHtmlContent(component.getLabelInfo()));
    }

    renderLabel(component, html) {
        let el = $(html).find('[data-ym-role="menu-item-title"]');
        if (el) el.html(this.normalizeHtmlContent(component.getLabel()));
    }

    renderIcon(component, html, icon) {
        let el = $(html).find('[data-ym-role="menu-item-icon"]');
        let value = typeof icon === 'undefined' ? component.getIcon() : icon;
        if (typeof value === 'string' && value.trim().startsWith('<')) {
            let wrapper = $('<div>' + value + '</div>');
            let svgEl = wrapper.find('svg');
            if (svgEl) {
                svgEl.css('width', '15px');
                svgEl.css('height', '15px');
                svgEl.css('filter', ' brightness(0) invert(1)');
            }
            value = wrapper.html();
        }
        if (el) el.html(this.normalizeHtmlContent(value));
    }

    insertChild(parent, child) {
        let role = child.getRole();
        // The child is already in the owner's list, but its DOM has not been inserted yet.
        if (parent.getChildrenInRole(role).length === 1) {
            let slot = this.resolveInsertTarget(parent, {role});
            if (slot != null) {
                slot.html('');
            }
        }
        super.insertChild(parent, child);
    }

    installDomListeners(component) {
        $("#" + component.getId()).on('click', {component: component}, this.actionPerformed);
    }

    uninstallDomListeners(component) {
        $("#" + component.getId()).off('click', this.actionPerformed);
    }

    htmlInserted(component) {
        super.htmlInserted(component);
    }

    htmlRemoved(component) {
        component.setSelected(false);
        super.htmlRemoved(component);
    }

    actionPerformed(e) {
        let component = e.data.component;
        if (!component.isEnable()) {
            return;
        }
        let command = component.getActionCommand()
        if (typeof command === "undefined") {
            return;
        }
        let actionEvent = new ActionEvent(component, component.getActionCommand());
        component.actionPerformed(actionEvent);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'LABEL_CHANGED') {

            let item = propertyEvent.getSource();
            if (item.hasCustomContent()) {
                return;
            }
            this.renderLabel(item, item.getHtml());
        } else if (name === 'ICON_CHANGED') {
            let item = propertyEvent.getSource();
            if (item.hasCustomContent()) {
                return;
            }

            this.renderIcon(item, item.getHtml());
        } else if (name === 'SET_LABEL_INFO') {

            let item = propertyEvent.getSource();
            if (item.hasCustomContent()) {
                return;
            }

            let menu = item.getMenu();
            let html = item.getHtml();

            if (menu != null) {
                this.renderArrow(html);
            } else {
                this.renderLabelInfo(item, html);
            }
        } else if (name === 'POPUP_MENU_CHANGED') {

            let item = propertyEvent.getSource();
            if (item.hasCustomContent()) {
                return;
            }

            let menu = item.getMenu();
            let html = item.getHtml();

            if (menu != null) {
                this.renderArrow(html);
            } else {
                this.renderLabelInfo(item, html);
            }
        } else if (name === 'COMPONENT_REMOVED') {
            let parent = propertyEvent.getSource();

            if (parent.hasCustomContent()) {
                return;
            }

            let child = propertyEvent.getNewValue();
            let role = child.getRole();
            let html = parent.getHtml();

            if (role === 'label') {
                this.renderLabel(parent, html);
            } else if (role === 'info') {
                let menu = parent.getMenu();
                let html = parent.getHtml();

                if (menu != null) {
                    this.renderArrow(html);
                } else {
                    this.renderLabelInfo(parent, html);
                }
            } else if (role === 'icon') {
                this.renderIcon(parent, html);
            }
        }
    }
}
