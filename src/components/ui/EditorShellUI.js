import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/editor-shell-container.html";
import {createRoleTemplate} from "./RoleTemplate";

const EDITOR_SHELL_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        editor: '[data-ym-role="editor-shell-content"]',
        content: '[data-ym-role="editor-shell-content"]'
    },
    defaultRole: 'editor',
    requiredRoles: ['editor-shell-root', 'editor-shell-content']
});

var ui = null;

export default class EditorShellUI extends ComponentUI {

    static createUi() {
        if (ui == null) {
            ui = new EditorShellUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return EDITOR_SHELL_ROLE_TEMPLATE;
    }
}
