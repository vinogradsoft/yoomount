import ComponentUI from "./ComponentUI";
import {createRoleTemplate} from "./RoleTemplate";

const EXTERNAL_PLUGIN_HOST_ROLE_TEMPLATE = createRoleTemplate({
    html: '<div class="cmln-external-plugin-host" data-ym-role="external-plugin-host"><div class="cmln-external-plugin-content" data-ym-role="external-plugin-content"></div></div>',
    roles: {
        content: '[data-ym-role="external-plugin-content"]'
    },
    defaultRole: 'content',
    requiredRoles: ['external-plugin-host', 'external-plugin-content']
});

var ui = null;

export default class ExternalPluginHostUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi() {
        if (ui == null) {
            ui = new ExternalPluginHostUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return EXTERNAL_PLUGIN_HOST_ROLE_TEMPLATE;
    }
}
