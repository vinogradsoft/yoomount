import ComponentUI from "./ComponentUI";
import container from '../html/top-bar-container.html';
import {assertRequiredRoles} from "./RoleContract";

var ui = null;
export default class TopBarUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new TopBarUI();
            return ui;
        }
        return ui;
    }
    getTemplate(component) {
        if (component != null && component.template != null) {
            return component.template;
        }
        return container;
    }
    createHtml(component) {
        this.createHtmlFromTemplate(component, this.getTemplate(component));
        assertRequiredRoles("TopBar", component.html, [
            "top-bar-root"
        ]);
    }

}
