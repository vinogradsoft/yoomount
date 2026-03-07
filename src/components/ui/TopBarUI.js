import ComponentUI from "./ComponentUI";
import container from '../html/top-bar-container.html';
import {assertRequiredRoles} from "./RoleContract";
import $ from "../../utils/DOMUtils.js";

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

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
        assertRequiredRoles("TopBar", component.html, [
            "top-bar-root"
        ]);
    }

}
