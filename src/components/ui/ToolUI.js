import ComponentUI from "./ComponentUI";
import container from '../../themes/studio/html/tool-container.html';
import Model from "../ToolModel";
import ActionEvent from "../event/ActionEvent";
import {createRoleTemplate} from "./RoleTemplate";
import {setStateFlag} from "./StateContract";
import $ from "../../utils/DOMUtils.js";

const TOOL_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {},
    defaultRole: null,
    requiredRoles: ['tool-root', 'tool-icon']
});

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

    getBuiltinRoleTemplate() {
        return TOOL_ROLE_TEMPLATE;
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
        super.createHtml(component);
    }

    rebuildHtml(component) {
        let manager = component.getMenuManager?.();
        let rebind = component.isDocumentInserted() && manager?.getComponent() === component;
        if (rebind) {
            manager.deleteComponent(component);
        }
        try {
            return super.rebuildHtml(component);
        } finally {
            if (rebind) {
                manager.insertComponent(component);
            }
        }
    }

    installDomListeners(component) {
        $("#" + component.getId()).on('click', {component: component}, this.handleAction);
    }

    uninstallDomListeners(component) {
        $("#" + component.getId()).off('click', this.handleAction);
    }

    htmlInserted(component) {
        super.htmlInserted(component);
    }

    htmlRemoved(component) {
        super.htmlRemoved(component);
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
