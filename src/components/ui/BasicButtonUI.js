import ComponentUI from "./ComponentUI";
import container from '../html/icon-button/icon-button-container.html';
import Model from "../BasictButtonModel";
import ActionEvent from "../event/ActionEvent";
import $ from "jquery";

var ui = null;
export default class BasicButtonUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(comp) {
        if (ui == null) {
            ui = new BasicButtonUI();
            return ui;
        }
        return ui;
    }

    installModels(comp) {
        let model = comp.getModel();
        if (typeof model === "undefined") {
            model = this.createModel(comp);
            comp.setModel(model);
        }
    }

    createModel(comp) {
        return new Model();
    }

    createHtml(comp) {
        comp.html = $(container).attr('id', comp.getID());
    }

    htmlInserted(component) {
        $("#" + component.getID()).on('click', {component: component}, this.handleAction);
    }

    htmlRemoved(component) {
        $("#" + component.getID()).off('click', this.handleAction);
    }

    handleAction(e) {
        let component = e.data.component;
        let actionEvent = new ActionEvent(component, component.getActionCommand());
        component.actionPerformed(actionEvent);
    }

    transform(comp) {
        let model = comp.getModel();
        if (!model) {
            return;
        }
        let selector = '#' + comp.getID();

        if (model.isEnabled()) {
            $(selector).removeClass('cmln-disabled');
        } else {
            $(selector).addClass('cmln-disabled');
            $(selector).removeClass('cmln-selected');
            return;
        }

        if (model.isSelected()) {
            $(selector).addClass('cmln-selected');
        } else {
            $(selector).removeClass('cmln-selected');
        }
    }

}
