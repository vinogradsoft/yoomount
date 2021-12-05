import ToolUI from "./ToolUI";
import container from '../html/menu-item/menu-item-container.html';
import arrow from '../html/menu-item/icons/arrow.svg';
import Model from "../MenuItemModel";
import ActionEvent from "../event/ActionEvent";
import $ from "jquery";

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

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
    }

    createModel(component) {
        return new Model();
    }

    getDefaultSelectorOfIconSpace(component) {
        return '.cmln-item-icon';
    }

    getDefaultSelectorOfInfoSpace(component) {
        return '.cmln-item-info';
    }

    getDefaultSelectorOfLabelSpace(component) {

        return '.cmln-item-text';
    }

    transform(component) {
        let model = component.getModel();
        let html = component.getHtml();
        if (!model) {
            return;
        }
        let enabled = model.isEnabled();

        if (enabled) {
            $(html).removeClass('cmln-disabled');
        } else {
            $(html).addClass('cmln-disabled');
            $(html).removeClass('cmln-selected');
        }

        let selected = model.isSelected();

        if (selected && enabled) {
            $(html).addClass('cmln-selected');
        } else {
            $(html).removeClass('cmln-selected');
        }

    }

    renderArrow(html) {
        $(html).find('.cmln-item-info').html(arrow);
    }

    renderLabelInfo(component, html) {
        $(html).find('.cmln-item-info').html(component.getLabelInfo());
    }

    renderLabel(component, html) {
        $(html).find('.cmln-item-text').html(component.getLabel());
    }

    renderIcon(component, html, icon) {
        $(html).find('.cmln-item-icon').html(icon);
    }

    htmlInserted(component) {
        $("#" + component.getID()).on('click', {component: component}, this.actionPerformed);
    }

    htmlRemoved(component) {
        super.htmlRemoved(component);
        component.setSelected(false);
        $("#" + component.getID()).off('click', this.actionPerformed);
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
            icon = $(icon).css('width', '15px');
            icon = $(icon).css('height', '15px');
            icon = $(icon).css('filter', ' brightness(0) invert(1)');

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
            let space = child.getInsertSpaceSelector();
            let html = parent.getHtml();

            if (space === 'label') {
                $(html).find('.cmln-item-text').html('');
            } else if (space === 'info') {
                $(html).find('.cmln-item-info').html('');
            } else if (space === 'icon') {
                $(html).find('.cmln-item-icon').html('');
            }

        } else if (name === 'COMPONENT_REMOVED') {
            let parent = propertyEvent.getSource();

            let count = parent.getComponentCount();
            if (count > 0) {
                return;
            }

            let child = propertyEvent.getNewValue();
            let space = child.getInsertSpaceSelector();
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
