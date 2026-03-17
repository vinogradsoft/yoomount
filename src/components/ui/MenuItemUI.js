import ToolUI from "./ToolUI";
import container from '../html/menu-item-container.html';
import arrow from '../html/menu-item-arrow.svg';
import Model from "../MenuItemModel";
import ActionEvent from "../event/ActionEvent";
import {assertRequiredRoles} from "./RoleContract";
import {setStateFlag} from "./StateContract";
import $ from "../../utils/DOMUtils.js";

var ui = null;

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

    installUI(component) {
        component.addPropertyChangeListener(this);
        super.installUI(component);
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
        assertRequiredRoles("MenuItem", component.html, [
            "menu-item-root",
            "menu-item-icon",
            "menu-item-title",
            "menu-item-info"
        ]);
    }

    createModel(component) {
        return new Model();
    }

    getDefaultSelectorOfIconSpace(component) {
        return '[data-ym-role="menu-item-icon"]';
    }

    getDefaultSelectorOfInfoSpace(component) {
        return '[data-ym-role="menu-item-info"]';
    }

    getDefaultSelectorOfLabelSpace(component) {

        return '[data-ym-role="menu-item-title"]';
    }

    transform(component) {
        let model = component.getModel();
        let html = component.getHtml();
        if (!model) {
            return;
        }
        let enabled = model.isEnabled();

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
        if (el) el.html(arrow);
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
        if (el) el.html(this.normalizeHtmlContent(value));
    }

    resolveSlotElement(html, space) {
        if (space === 'label') {
            return $(html).find('[data-ym-role="menu-item-title"]');
        }
        if (space === 'info') {
            return $(html).find('[data-ym-role="menu-item-info"]');
        }
        if (space === 'icon') {
            return $(html).find('[data-ym-role="menu-item-icon"]');
        }
        return null;
    }

    isChildAlreadyInserted(slotElement, child) {
        if (slotElement == null || child == null || typeof child.getHtml !== 'function') {
            return false;
        }

        let childHtml = child.getHtml();
        if (childHtml == null || typeof childHtml.get !== 'function') {
            return false;
        }

        let slotNode = slotElement.get();
        let childNode = childHtml.get();
        if (slotNode == null || childNode == null) {
            return false;
        }

        return childNode.parentElement === slotNode;
    }

    clearSlotForChild(parent, child) {
        let space = child.getInsertSpaceName() || child.getInsertSpaceSelector();
        let html = parent.getHtml();
        let slotElement = this.resolveSlotElement(html, space);
        if (slotElement == null) {
            return;
        }

        if (this.isChildAlreadyInserted(slotElement, child)) {
            return;
        }

        slotElement.html('');
    }

    htmlInserted(component) {
        $("#" + component.getId()).on('click', {component: component}, this.actionPerformed);
    }

    htmlRemoved(component) {
        super.htmlRemoved(component);
        component.setSelected(false);
        $("#" + component.getId()).off('click', this.actionPerformed);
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
            let count = item.getComponentCount();
            if (count > 0) {
                return;
            }
            this.renderLabel(item, item.getHtml());
        } else if (name === 'ICON_CHANGED') {
            let icon = propertyEvent.getNewValue();
            // If icon is SVG string, wrap it in a div and apply CSS
            if (typeof icon === 'string' && icon.trim().startsWith('<')) {
                let wrapper = $('<div>' + icon + '</div>');
                if (wrapper) {
                    let svgEl = wrapper.find('svg');
                    if (svgEl) {
                        svgEl.css('width', '15px');
                        svgEl.css('height', '15px');
                        svgEl.css('filter', ' brightness(0) invert(1)');
                    }
                    icon = wrapper.html();
                }
            }

            let item = propertyEvent.getSource();
            let count = item.getComponentCount();
            if (count > 0) {
                return;
            }

            this.renderIcon(item, item.getHtml(), icon);
        } else if (name === 'SET_LABEL_INFO') {

            let item = propertyEvent.getSource();
            let count = item.getComponentCount();
            if (count > 0) {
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
            let count = item.getComponentCount();
            if (count > 0) {
                return;
            }

            let menu = item.getMenu();
            let html = item.getHtml();

            if (menu != null) {
                this.renderArrow(html);
            } else {
                this.renderLabelInfo(item, html);
            }
        } else if (name === 'COMPONENT_ADDED') {
            let parent = propertyEvent.getSource();
            let child = propertyEvent.getNewValue();
            this.clearSlotForChild(parent, child);

        } else if (name === 'COMPONENT_REMOVED') {
            let parent = propertyEvent.getSource();

            let count = parent.getComponentCount();
            if (count > 0) {
                return;
            }

            let child = propertyEvent.getNewValue();
            let space = child.getInsertSpaceName() || child.getInsertSpaceSelector();
            let html = parent.getHtml();

            if (space === 'label') {
                this.renderLabel(parent, html);
            } else if (space === 'info') {
                let menu = parent.getMenu();
                let html = parent.getHtml();

                if (menu != null) {
                    this.renderArrow(html);
                } else {
                    this.renderLabelInfo(parent, html);
                }
            } else if (space === 'icon') {
                this.renderIcon(parent, html);
            }
        }
    }
}
