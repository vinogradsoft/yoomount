import ComponentUI from "./ComponentUI";
import container from '../html/tool-container.html';
import Model from "../ToolModel";
import ActionEvent from "../event/ActionEvent";
import $ from "../../utils/DOMUtils.js";

var ui = null;
export default class ToolUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new ToolUI();
            return ui;
        }
        return ui;
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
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
        component.html = $(container).attr('id', component.getID());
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

    transform(component) {
        let model = component.getModel();
        if (!model) {
            return;
        }
        let html = component.getHtml();
        
        let iconEl = $(html).find('.cmln-icon');
        if (iconEl) iconEl.html(this.normalizeHtmlContent(component.getIcon()));
        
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

    normalizeHtmlContent(content) {
        if (content == null) {
            return '';
        }

        if (typeof content === 'string') {
            let value = content.trim();
            if (value === 'null' || value === 'undefined') {
                return '';
            }
        }

        return content;
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'ID_CHANGED') {
            let tool = propertyEvent.getSource();
            let id = propertyEvent.getNewValue();
            let html = tool.getHtml();

            $(html).attr('id', id);
        }
    }
}
