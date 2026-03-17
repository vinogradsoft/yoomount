import ComponentUI from "./ComponentUI";
import container from "../html/tabbed-pane-container.html";
import {assertRequiredRoles} from "./RoleContract";
import $ from "../../utils/DOMUtils.js";

export default class TabbedPaneUI extends ComponentUI {

    constructor() {
        super();
        this.template = container;
    }

    static createUi(component) {
        return new TabbedPaneUI();
    }

    getTemplate(component) {
        if (component != null && component.template != null) {
            return component.template;
        }
        return container;
    }

    createHtml(component) {
        this.createHtmlFromTemplate(component, this.getTemplate(component));
        assertRequiredRoles("TabbedPane", component.html, [
            "tabs-container",
            "workspace-container"
        ]);
    }

    installUI(component) {
        component.addComponentChangeListener(this);
        component.addPropertyChangeListener(this.compHandler);
        component.addDocumentChangedListener(this.handler);
        component.setId("cmln-" + this.createId());
        this.installListeners(component);
        component.setLayoutManager(this.layoutManager);
        component.setHierarchyManager(this.hierarchyManager);
        this.createHtml(component);
        this.installDefaults(component);
        if (component.visible) {
            component.fireComponentVisible();
        } else {
            component.fireComponentHide();
        }
    }

    uninstallUI(component) {
        component.removeComponentChangeListener(this);
        component.removePropertyChangeListener(this.compHandler);
        component.removeDocumentChangedListener(this.handler);
        this.uninstallListeners(component);
        this.uninstallDefaults(component);
    }

    installDefaults(component) {
        if (typeof component.getTabContainer !== "function") {
            throw new Error("TabbedPaneUI requires getTabContainer()");
        }

        let tabContainer = component.getTabContainer();
        if (tabContainer == null) {
            throw new Error("TabbedPaneUI requires a TabContainer owner");
        }

        assertRequiredRoles("TabbedPane", component.getHtml(), [
            "tabs-container",
            "workspace-container"
        ]);
    }

    uninstallDefaults(component) {
    }

    getDefaultSelectorOfEditorSpace() {
        return '[data-ym-role="workspace-container"]';
    }

}
