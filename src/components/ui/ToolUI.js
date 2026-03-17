import ComponentUI from "./ComponentUI";
import container from '../html/tool-container.html';
import Model from "../ToolModel";
import ActionEvent from "../event/ActionEvent";
import {assertRequiredRoles} from "./RoleContract";
import {setStateFlag} from "./StateContract";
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
   getTemplate(component) {
        if (component != null && component.template != null) {
            return component.template;
        }
        return container;
    }
    createHtml(component) {
        this.createHtmlFromTemplate(component, this.getTemplate(component));
        assertRequiredRoles("Tool", component.html, [
            "tool-root",
            "tool-icon"
        ]);
    }

    htmlInserted(component) {
        $("#" + component.getId()).on('click', {component: component}, this.handleAction);
    }

    htmlRemoved(component) {
        $("#" + component.getId()).off('click', this.handleAction);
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
        
        let iconEl = $(html).find('[data-ym-role="tool-icon"]');
        if (iconEl) iconEl.html(this.normalizeHtmlContent(component.getIcon()));
        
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
