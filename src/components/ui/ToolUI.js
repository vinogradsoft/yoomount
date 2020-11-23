import ComponentUI from "./ComponentUI";
import container from '../html/tool/tool-container.html';
import Model from "../ToolModel";
import ActionEvent from "../event/ActionEvent";
import $ from "jquery";

var ui = null;
export default class ToolUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(comp) {
        if (ui == null) {
            ui = new ToolUI();
            return ui;
        }
        return ui;
    }

    installListeners(comp) {
        comp.addPropertyChengeListener(this);
    }

    uninstallListeners(comp) {
        comp.removePropertyChengeListener(this);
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
        let html = comp.getHtml();
        
        $(html).find('.cmln-icon').html(comp.getIcon());
        
        if (model.isEnabled()) {
            $(html).removeClass('cmln-disabled');
        } else {
            $(html).addClass('cmln-disabled');
            $(html).removeClass('cmln-selected');
            return;
        }

        if (model.isSelected()) {
            $(html).addClass('cmln-selected');
        } else {
            $(html).removeClass('cmln-selected');
        }
        
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name == 'ID_CHANGED') {
            let tool = proppertyEvent.getSource();
            let id = proppertyEvent.getNewValue();
            let html = tool.getHtml();

            $(html).attr('id', id);
        }
    }
}
