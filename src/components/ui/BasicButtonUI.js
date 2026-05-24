import ComponentUI from "./ComponentUI";
import container from '../../themes/studio/html/icon-button-container.html';
import Model from "../ToolModel";
import ActionEvent from "../event/ActionEvent";
import {createRoleTemplate} from "./RoleTemplate";
import {setStateFlag} from "./StateContract";
import $ from "../../utils/DOMUtils.js";

const BASIC_BUTTON_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {},
    defaultRole: null,
    requiredRoles: ['icon-button-root']
});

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

    getBuiltinRoleTemplate() {
        return BASIC_BUTTON_ROLE_TEMPLATE;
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
