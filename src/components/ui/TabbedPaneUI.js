import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/tabbed-pane-container.html";
import {createRoleTemplate} from "./RoleTemplate";
import $ from "../../utils/DOMUtils.js";
import TabbedPaneSplitDropZone from "../../dnd2/TabbedPaneSplitDropZone";

const TABBED_PANE_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        tabContainer: '[data-ym-role="tabs-container"]',
        editor:       '[data-ym-role="workspace-container"]'
    },
    defaultRole: 'editor',
    requiredRoles: ['tabs-container', 'workspace-container']
});

export default class TabbedPaneUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(component) {
        return new TabbedPaneUI();
    }

    getBuiltinRoleTemplate() {
        return TABBED_PANE_ROLE_TEMPLATE;
    }

    createHtml(component) {
        super.createHtml(component);
        component.setDropZoneProgram("workspace-split", new TabbedPaneSplitDropZone());
    }

    installUI(component) {
        super.installUI(component);
        this.installDefaults(component);
    }

    uninstallUI(component) {
        this.uninstallDefaults(component);
        super.uninstallUI(component);
    }

    installDefaults(component) {
        if (typeof component.getTabContainer !== "function") {
            throw new Error("TabbedPaneUI requires getTabContainer()");
        }

        let tabContainer = component.getTabContainer();
        if (tabContainer == null) {
            throw new Error("TabbedPaneUI requires a TabContainer owner");
        }
    }

    uninstallDefaults(component) {
    }

}
