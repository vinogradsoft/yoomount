import ComponentUI from "./ComponentUI";
import container from '../html/tab/tab-container.html';
import Model from "../TabModel";
import ActionEvent from "../event/ActionEvent";
import ToolUI from "./ToolUI";
import $ from "jquery";

var ui = null;
export default class TabUI extends ToolUI {

    constructor() {
        super();
    }

    static createUi(comp) {
        if (ui == null) {
            ui = new TabUI();
            return ui;
        }
        return ui;
    }

    createHtml(comp) {
        comp.html = $(container).attr('id', comp.getID());
    }

    createModel(comp) {
        return new Model();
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

        this.renderLabel(comp, html);
        this.renderIcon(comp, html);
    }

    renderLabel(comp, html) {
        $(html).find('.cmln-tab-text').html(comp.getLabel());
    }

    renderIcon(comp, html) {
        $(html).find('.cmln-tab-icon').html(comp.getIcon());
    }

    htmlInserted(component) {
        $("#" + component.getID()).on('click', '.cmln-tab-close', {component: component}, this.actionPerformed);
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

}
