import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/tab-container-container.html";
import TabContextMenuController from "./TabContextMenuController";
import TabOverflowController from "./TabOverflowController";
import {createRoleTemplate} from "./RoleTemplate";
import {setStateFlag} from "./StateContract";
import $ from "../../utils/DOMUtils.js";
import TabContainerDropZone from "../../dnd2/TabContainerDropZone";

const TAB_CONTAINER_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        tabs:              '[data-ym-role="tabs-list"]',
        tabHeaderControls: '[data-ym-role="tabs-header-controls"]'
    },
    defaultRole: 'tabs',
    requiredRoles: ['tabs-list', 'tabs-overflow-space', 'tabs-header-controls']
});

var ui = null;

export default class TabContainerUI extends ComponentUI {

    constructor() {
        super();
        this.overflowControllers = new WeakMap();
        this.contextMenuControllers = new WeakMap();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new TabContainerUI();
            return ui;
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return TAB_CONTAINER_ROLE_TEMPLATE;
    }

    installModels(component) {
        let selModel = component.getSelectedModel();
        if (selModel == null) {
            throw new Error("TabContainer requires selectedModel before UI install");
        }
    }

    createHtml(component) {
        super.createHtml(component);
        component.setDropZoneProgram("tabs", new TabContainerDropZone());
    }

    installDomListeners(component) {
        let id = "#" + component.getId();
        $(id + ' [data-ym-role="tabs-list"]').on("click", '[data-ym-role="tab-root"]', {component: component}, this.executeHandle);
    }

    uninstallDomListeners(component) {
        let id = "#" + component.getId();
        $(id + ' [data-ym-role="tabs-list"]').off("click", '[data-ym-role="tab-root"]', this.executeHandle);
    }

    htmlInserted(component) {
        super.htmlInserted(component);
        this.installOverflowController(component);
        this.installContextMenuController(component);
    }

    htmlRemoved(component) {
        this.uninstallContextMenuController(component);
        this.uninstallOverflowController(component);
        super.htmlRemoved(component);
    }

    executeHandle(e) {
        let component = e.data.component;
        let tabId = $(e.currentTarget).attr("data-ym-context-id");
        if (typeof tabId !== "string" || tabId.length < 1) {
            return true;
        }

        if (typeof component.isTabDisabled === "function" && component.isTabDisabled(tabId)) {
            return true;
        }

        if (typeof component.requestSelectTabById === "function") {
            component.requestSelectTabById(tabId);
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

        let defaultRole = this.getDefaultRole(component);
        let selector = this.getRoleSelector(component, defaultRole);
        let root = selector ? $(compHtml).find(selector) : $(compHtml);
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

            let tabId = typeof component.getTabContextId === "function"
                ? component.getTabContextId(tab)
                : tab.getId();
            orderedTabIds.push(tabId);

            let tabHtml = typeof tab.getHtml === "function" ? tab.getHtml() : null;
            let tabElement = tabHtml != null && typeof tabHtml.get === "function"
                ? tabHtml.get()
                : null;

            if (!(tabElement instanceof Element) || tabId == null) {
                continue;
            }

            tabElement.setAttribute("data-ym-context-id", tabId);
            rootElement.appendChild(tabElement);
            setStateFlag(tabElement, "selected", tabId === selectedTabId);
        }

        this.syncHeaderControls(component);
        this.refreshOverflowController(component);
        this.refreshContextMenuController(component);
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

    preserveOverflowScrollOnNextRefresh(component) {
        let controller = this.overflowControllers.get(component);
        return controller != null && typeof controller.preserveScrollOnNextRefresh === "function"
            ? controller.preserveScrollOnNextRefresh()
            : false;
    }

    preserveOverflowTabPositionOnNextRefresh(component, tabId, offsetLeft, targetIndex = null) {
        let controller = this.overflowControllers.get(component);
        return controller != null && typeof controller.preserveTabPositionOnNextRefresh === "function"
            ? controller.preserveTabPositionOnNextRefresh(tabId, offsetLeft, targetIndex)
            : false;
    }

    clearOverflowScrollPreservation(component) {
        let controller = this.overflowControllers.get(component);
        return controller != null && typeof controller.clearScrollPreservation === "function"
            ? controller.clearScrollPreservation()
            : false;
    }

    uninstallOverflowController(component) {
        let controller = this.overflowControllers.get(component);
        if (controller == null) {
            return;
        }

        controller.destroy();
        this.overflowControllers.delete(component);
    }

    installContextMenuController(component) {
        this.uninstallContextMenuController(component);

        let rootElement = document.getElementById(component.getId());
        if (!(rootElement instanceof Element)) {
            return;
        }

        let controller = new TabContextMenuController(component);
        controller.attach(rootElement);
        this.contextMenuControllers.set(component, controller);
    }

    refreshContextMenuController(component) {
        let controller = this.contextMenuControllers.get(component);
        if (controller != null) {
            controller.refresh();
        }
    }

    uninstallContextMenuController(component) {
        let controller = this.contextMenuControllers.get(component);
        if (controller == null) {
            return;
        }

        controller.destroy();
        this.contextMenuControllers.delete(component);
    }

}
