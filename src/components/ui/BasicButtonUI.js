import ComponentUI from "./ComponentUI";
import container from '../html/icon-button-container.html';
import Model from "../BasicButtonModel";
import ActionEvent from "../event/ActionEvent";
import {setStateFlag} from "./StateContract";
import $ from "../../utils/DOMUtils.js";

var ui = null;
export default class BasicButtonUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new BasicButtonUI();
            return ui;
        }
        return ui;
    }

    installModels(component) {
        let model = component.getModel();
        if (typeof model === "undefined") {
            model = this.createModel(component);
            component.setModel(model);
        }
    }

    createModel(component) {
        return new Model();
    }

    createHtml(component) {
        component.html = $(container).attr('id', component.getId());
    }

    htmlInserted(component) {
        $("#" + component.getId()).on('click', {component: component}, this.handleAction);
    }

    htmlRemoved(component) {
        $("#" + component.getId()).off('click', this.handleAction);
    }

    handleAction(e) {
        let component = e.data.component;
        if (component != null && typeof component.isEnable === "function" && !component.isEnable()) {
            return;
        }

        let actionCommand = component != null && typeof component.getActionCommand === "function"
            ? component.getActionCommand()
            : undefined;
        if (typeof actionCommand === "undefined") {
            return;
        }

        let actionEvent = new ActionEvent(component, actionCommand);
        component.actionPerformed(actionEvent);
    }

    transform(component) {
        let model = component.getModel();
        if (!model) {
            return;
        }
        let html = component.getHtml();

        if (model.isEnabled()) {
            setStateFlag(html, "disabled", false);
        } else {
            setStateFlag(html, "disabled", true);
            setStateFlag(html, "selected", false);
            return;
        }

        if (model.isSelected()) {
            setStateFlag(html, "selected", true);
        } else {
            setStateFlag(html, "selected", false);
        }
    }

}
