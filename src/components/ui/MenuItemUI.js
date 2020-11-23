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

    static createUi(comp) {
        if (ui == null) {
            ui = new MenuItemUI();
            return ui;
        }
        return ui;
    }

    installUI(comp) {
        comp.addPropertyChengeListener(this);
        super.installUI(comp);
    }

    uninstallListeners(comp) {
        comp.removePropertyChengeListener(this);
    }

    createHtml(comp) {
        comp.html = $(container).attr('id', comp.getID());
    }

    createModel(comp) {
        return new Model();
    }

    getDefaultSelectorOfIconSpace(comp) {
        return '.cmln-item-icon';
    }

    getDefaultSelectorOfInfoSpace(comp) {
        return '.cmln-item-info';
    }

    getDefaultSelectorOfLabelSpace(comp) {

        return '.cmln-item-text';
    }

    transform(comp) {
        let model = comp.getModel();
        let html = comp.getHtml();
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

    renderLabelInfo(comp, html) {
        $(html).find('.cmln-item-info').html(comp.getLabelInfo());
    }

    renderLabel(comp, html) {
        $(html).find('.cmln-item-text').html(comp.getLabel());
    }

    renderIcon(comp, html, icon) {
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
        let actionEvent = new ActionEvent(component, component.getActionCommand());
        component.actionPerformed(actionEvent);
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name == 'LABEL_CHANGED') {

            let item = proppertyEvent.getSource();
            let count = item.getComponentCount();
            if (count > 0) {
                return;
            }
            this.renderLabel(item, item.getHtml());
        } else if (name == 'ICON_CHANGED') {
            let icon = proppertyEvent.getNewValue();
            icon = $(icon).css('width', '15px');
            icon = $(icon).css('height', '15px');
            icon = $(icon).css('filter', ' brightness(0) invert(1)');
         
            let item = proppertyEvent.getSource();
            let count = item.getComponentCount();
            if (count > 0) {
                return;
            }

            this.renderIcon(item, item.getHtml(), icon);
        } else if (name == 'SET_LABEL_INFO') {

            let item = proppertyEvent.getSource();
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
        } else if (name == 'POPUP_MENU_CHANGED') {

            let item = proppertyEvent.getSource();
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
            let parent = proppertyEvent.getSource();
            let child = proppertyEvent.getNewValue();
            let space = child.getIndicateInsert();
            let html = parent.getHtml();

            if (space === 'label') {
                $(html).find('.cmln-item-text').html('');
            } else if (space === 'info') {
                $(html).find('.cmln-item-info').html('');
            } else if (space === 'icon') {
                $(html).find('.cmln-item-icon').html('');
            }

        } else if (name === 'COMPONENT_REMOVED') {
            let parent = proppertyEvent.getSource();

            let count = parent.getComponentCount();
            if (count > 0) {
                return;
            }

            let child = proppertyEvent.getNewValue();
            let space = child.getIndicateInsert();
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
