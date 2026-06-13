import ComponentUI from "./ComponentUI";
import container from '../../themes/studio/html/top-bar-container.html';
import {createRoleTemplate} from "./RoleTemplate";

const TOP_BAR_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    requiredRoles: ['top-bar-root']
});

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

    getBuiltinRoleTemplate() {
        return TOP_BAR_ROLE_TEMPLATE;
    }
}
