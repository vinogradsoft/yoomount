import ComponentUI from "./ComponentUI";
import container from "../html/tab-container-container.html";
import TabOverflowController from "./TabOverflowController";
import {assertRequiredRoles} from "./RoleContract";
import {setStateFlag} from "./StateContract";
import $ from "../../utils/DOMUtils.js";
import panelContainer from "../html/panel-container.html";

var ui = null;

export default class TabContainerUI extends ComponentUI {

    constructor() {
        super();
        this.overflowControllers = new WeakMap();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new TabContainerUI();
            return ui;
        }
        return ui;
    }

    installModels(component) {
        let selModel = component.getSelectedModel();
        if (selModel == null) {
            throw new Error("TabContainer requires selectedModel before UI install");
        }
    }

    getTemplate(component) {
        if (component != null && component.template != null) {
            return component.template;
        }
        return container;
    }

    createHtml(component) {
        this.createHtmlFromTemplate(component, this.getTemplate(component));
        assertRequiredRoles("TabContainer", component.html, [
            "tabs-list",
            "tabs-overflow-space",
            "tabs-header-controls"
        ]);
    }

    htmlInserted(component) {
        let id = "#" + component.getId();
        $(id + ' [data-ym-role="tabs-list"]').on("click", '[data-ym-role="tab-root"]', {component: component}, this.executeHandle);
        this.installOverflowController(component);
    }

    htmlRemoved(component) {
        this.uninstallOverflowController(component);
        let id = "#" + component.getId();
        $(id + ' [data-ym-role="tabs-list"]').off("click", '[data-ym-role="tab-root"]', this.executeHandle);
    }

    executeHandle(e) {
        let component = e.data.component;
        let tabId = $(e.currentTarget).attr("id");
        if (typeof tabId !== "string" || tabId.length < 1) {
            return true;
        }

        if (typeof component.isTabDisabled === "function" && component.isTabDisabled(tabId)) {
            return true;
        }

        if (typeof component.selectTabById === "function") {
            component.selectTabById(tabId);
        }

        return true;
    }

    transform(component) {
        let tabs = typeof component.getTabs === "function" ? component.getTabs() : [];
        let selectedTabId = typeof component.getSelectedTabId === "function"
            ? component.getSelectedTabId()
            : null;
        let compHtml = component.getHtml();
        if (compHtml == null) {
            return;
        }

        let root = $(compHtml).find(component.getSpaceSelector());
        if (root == null || typeof root.get !== "function") {
            return;
        }

        let rootElement = root.get();
        if (!(rootElement instanceof Element)) {
            return;
        }

        let orderedTabIds = [];
        for (let i = 0; i < tabs.length; i++) {
            let tab = tabs[i];
            if (tab == null || typeof tab.getId !== "function") {
                continue;
            }

            let tabId = tab.getId();
            orderedTabIds.push(tabId);

            let tabElement = document.getElementById(tabId);
            if (tabElement == null && typeof tab.getHtml === "function") {
                let tabHtml = tab.getHtml();
                if (tabHtml != null && typeof tabHtml.get === "function") {
                    tabElement = tabHtml.get();
                }
            }

            if (tabElement instanceof Element) {
                rootElement.appendChild(tabElement);
                setStateFlag(tabElement, "selected", tabId === selectedTabId);
            }
        }

        this.syncHeaderControls(component);
        this.refreshOverflowController(component);
    }

    syncHeaderControls(component) {
        let activeControls = typeof component.getActiveTabHeaderControls === "function"
            ? component.getActiveTabHeaderControls()
            : [];
        let allControls = typeof component.getAllTabHeaderControls === "function"
            ? component.getAllTabHeaderControls()
            : [];
        let activeSet = new Set(Array.isArray(activeControls) ? activeControls : []);

        for (let i = 0; i < allControls.length; i++) {
            let control = allControls[i];
            if (control == null || typeof control.setVisible !== "function") {
                continue;
            }
            control.setVisible(activeSet.has(control));
        }
    }

    installOverflowController(component) {
        this.uninstallOverflowController(component);

        let rootElement = document.getElementById(component.getId());
        if (!(rootElement instanceof Element)) {
            return;
        }

        let controller = new TabOverflowController(component);
        controller.attach(rootElement);
        this.overflowControllers.set(component, controller);
    }

    refreshOverflowController(component) {
        let controller = this.overflowControllers.get(component);
        if (controller != null) {
            controller.refresh();
        }
    }

    uninstallOverflowController(component) {
        let controller = this.overflowControllers.get(component);
        if (controller == null) {
            return;
        }

        controller.destroy();
        this.overflowControllers.delete(component);
    }

    getDefaultSpaceSelector() {
        return '[data-ym-role="tabs-list"]';
    }

}
