import ComponentUI from "./ComponentUI";
import container from "../html/tab-container-container.html";
import SelectedInstrumentsModel from "../SelectedInstrumentsModel";
import DefaultTebContainerModel from "../DefaultTebContainerModel";
import PopUpMenu from "../PopUpMenu";
import MenuItem from "../MenuItem";
import FleetinglyMenuManager from "../FleetinglyMenuManager";
import IconButton from "../IconButton";
import {assertRequiredRoles} from "./RoleContract";
import $ from "../../utils/DOMUtils.js";

var ui = null;

export default class TabContainerUI extends ComponentUI {

    constructor() {
        super();
        this.listPopupState = new WeakMap();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new TabContainerUI();
            return ui;
        }
        return ui;
    }

    installModels(component) {
        let model = component.getModel();
        if (model == null) {
            component.setModel(this.createTabsModel(component));
        }

        let selModel = component.getSelectedModel();
        if (selModel == null) {
            selModel = this.createModel(component);
            component.setSelectedModel(selModel);
        }

        let renderer = component.getRenderer();
        if (renderer == null) {
            component.setRenderer(this.createRenderer(component));
        }
    }

    createHtml(component) {
        component.html = $(container).attr("id", component.getID());
        assertRequiredRoles("TabContainer", component.html, [
            "tabs-list",
            "tabs-overflow-trigger"
        ]);
    }

    createModel() {
        return new SelectedInstrumentsModel();
    }

    createTabsModel() {
        return new DefaultTebContainerModel();
    }

    createRenderer() {
        return new TabRecordRenderer();
    }

    htmlInserted(component) {
        let id = "#" + component.getID();
        $(id + ' [data-ym-role="tabs-list"]').on("click", '[data-ym-role="tab-root"]', {component: component, ui: this}, this.executeHandle);
        $(id).on("mousedown", '[data-ym-role="tabs-overflow-trigger"]', {component: component, ui: this}, this.handleActionListTab);
    }

    htmlRemoved(component) {
        this.closeListPopup(component);
        let id = "#" + component.getID();
        $(id + ' [data-ym-role="tabs-list"]').off("click", '[data-ym-role="tab-root"]', this.executeHandle);
        $(id).off("mousedown", '[data-ym-role="tabs-overflow-trigger"]', this.handleActionListTab);
    }

    executeHandle(e) {
        let component = e.data.component;
        let model = component.getModel();
        if (model == null || typeof model.getIndexOf !== "function") {
            return true;
        }

        let tabId = $(e.currentTarget).attr("id");
        if (typeof tabId !== "string" || tabId.length < 1) {
            return true;
        }

        let idx = model.getIndexOf(tabId);
        if (idx < 0) {
            return true;
        }

        let selectedModel = component.getSelectedModel();
        if (selectedModel != null && typeof selectedModel.isDisabled === "function") {
            if (selectedModel.isDisabled(idx) || selectedModel.isDisabled(tabId)) {
                return true;
            }
        }

        if (typeof component.setSelected === "function") {
            component.setSelected(idx);
        }

        return true;
    }

    handleActionListTab(e) {
        if (e && typeof e.preventDefault === "function") {
            e.preventDefault();
        }

        let ui = e.data.ui;
        let tabContainer = e.data.component;

        let activePopup = ui.listPopupState.get(tabContainer);
        if (activePopup && activePopup.popup && activePopup.popup.isVisible()) {
            ui.closeListPopup(tabContainer);
            return true;
        }

        ui.closeListPopup(tabContainer);
        let model = tabContainer.getModel();
        if (model == null || typeof model.getCount !== "function" || typeof model.getItemAt !== "function") {
            return true;
        }

        let len = model.getCount();
        if (len < 1) {
            return true;
        }

        let handle = {
            actionPerformed(actionEvent) {
                let command = actionEvent.getActionCommand();
                let paramCommand = command.split("#");

                if (paramCommand[0] === "close") {
                    let id = paramCommand[1];
                    if (typeof tabContainer.removeTabById === "function") {
                        tabContainer.removeTabById(id);
                    } else {
                        tabContainer.removeItemOf(id);
                    }
                    ui.closeListPopup(tabContainer);
                    return;
                }

                if (paramCommand[0] === "select") {
                    let id = paramCommand[1];
                    if (typeof tabContainer.setSelectedByItemId === "function") {
                        tabContainer.setSelectedByItemId(id);
                    }
                    ui.closeListPopup(tabContainer);
                }
            }
        };

        let popup = new PopUpMenu();
        $(popup.getHtml()).attr("tabindex", "-1");

        let menuManager = new FleetinglyMenuManager();
        menuManager.setComponent(popup);
        let popupItems = [];

        for (let i = 0; i < len; i++) {
            let descriptor = ui.toPopupDescriptor(model.getItemAt(i));
            if (descriptor.id == null) {
                continue;
            }

            let menuItem = new MenuItem();
            menuItem.setLabel(descriptor.label);
            menuItem.setIcon(descriptor.icon);
            menuItem.setActionCommand("select#" + descriptor.id);
            menuItem.addActionListener(handle);

            let close = null;
            if (descriptor.closable !== false) {
                close = new IconButton();
                close.setActionCommand("close#" + descriptor.id);
                close.addActionListener(handle);
            }

            popup.add(menuItem);
            popupItems.push({menuItem, close});
        }

        if (popupItems.length === 0) {
            menuManager.setComponent(null);
            return true;
        }

        ui.listPopupState.set(tabContainer, {
            popup,
            handle,
            items: popupItems
        });

        let rectTarget = e.currentTarget.getBoundingClientRect();
        popup.setLocation(-99999, -99999);
        popup.setVisible(true);

        let popupElement = document.getElementById(popup.getID());
        let rect = popupElement.getBoundingClientRect();
        popup.setLocation(rectTarget.right - rect.width, rectTarget.bottom);
        ui.attachPopupItemControls(popupItems);
        let popupHtml = popup.getHtml();
        if (popupHtml) {
            $(popupHtml).focus();
        }

        let outsideHandler = function (domEvent) {
            let target = domEvent.target instanceof Element
                ? domEvent.target
                : domEvent.target && domEvent.target.parentElement;

            if (!target) {
                return;
            }

            let trigger = e.currentTarget;
            if (trigger instanceof Element && (target === trigger || trigger.contains(target))) {
                return;
            }

            let popupRoot = document.getElementById(popup.getID());
            if (popupRoot != null && popupRoot.contains(target)) {
                return;
            }

            ui.closeListPopup(tabContainer);
        };

        document.addEventListener("mousedown", outsideHandler, true);
        let state = ui.listPopupState.get(tabContainer);
        if (state) {
            state.outsideHandler = outsideHandler;
        }

        return true;
    }

    closeListPopup(component) {
        let state = this.listPopupState.get(component);
        if (!state) {
            return false;
        }

        if (typeof document !== "undefined" && typeof state.outsideHandler === "function") {
            document.removeEventListener("mousedown", state.outsideHandler, true);
        }

        let items = state.items || [];
        let handle = state.handle;
        for (let i = 0; i < items.length; i++) {
            let item = items[i];
            item.menuItem.removeActionListener(handle);
            if (item.close) {
                item.close.removeActionListener(handle);
            }
        }

        let popup = state.popup;
        if (popup) {
            let manager = popup.getMenuManager();
            if (popup.isVisible()) {
                popup.setVisible(false);
            }
            if (manager != null) {
                manager.setComponent(null);
            }
        }

        this.listPopupState.delete(component);
        return true;
    }

    attachPopupItemControls(items) {
        if (!Array.isArray(items)) {
            return;
        }

        for (let i = 0; i < items.length; i++) {
            let item = items[i];
            if (item == null || item.close == null) {
                continue;
            }
            if (item.close.getParent() === item.menuItem) {
                continue;
            }
            item.menuItem.addTo("info", item.close);
        }
    }

    transform(component) {
        let model = component.getModel();
        if (model == null || typeof model.getCount !== "function" || typeof model.getItemAt !== "function") {
            return;
        }

        let selectedModel = component.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.getSelectedIndex !== "function") {
            return;
        }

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
        let max = model.getCount();

        for (let i = 0; i < max; i++) {
            let item = model.getItemAt(i);
            let tab = item != null && item.tab != null ? item.tab : null;
            if (tab == null || typeof tab.getID !== "function") {
                continue;
            }

            let tabId = tab.getID();
            orderedTabIds.push(tabId);

            if (typeof tab.setSelected === "function") {
                tab.setSelected(selectedModel.getSelectedIndex() === i);
            }

            let tabElement = document.getElementById(tabId);
            if (tabElement == null && typeof tab.getHtml === "function") {
                let tabHtml = tab.getHtml();
                if (tabHtml != null && typeof tabHtml.get === "function") {
                    tabElement = tabHtml.get();
                }
            }

            if (tabElement instanceof Element) {
                rootElement.appendChild(tabElement);
            }
        }

        let remove = [];
        let children = rootElement.children;
        for (let i = 0; i < children.length; i++) {
            let child = children[i];
            if (!(child instanceof Element)) {
                continue;
            }
            let id = child.getAttribute("id");
            if (typeof id === "string" && id.length > 0 && orderedTabIds.indexOf(id) === -1) {
                remove.push(child);
            }
        }

        for (let i = 0; i < remove.length; i++) {
            remove[i].remove();
        }
    }

    toPopupDescriptor(item) {
        let tab = item != null ? item.tab : null;
        let id = item != null && typeof item.id === "string" && item.id.length > 0
            ? item.id
            : tab != null && typeof tab.getID === "function" ? tab.getID() : null;
        let label = item != null && typeof item.label === "string" && item.label.length > 0
            ? item.label
            : tab != null && typeof tab.getLabel === "function" ? tab.getLabel() : null;
        let icon = item != null && Object.prototype.hasOwnProperty.call(item, "icon")
            ? item.icon
            : tab != null && typeof tab.getIcon === "function" ? tab.getIcon() : "";
        let closable = item != null && Object.prototype.hasOwnProperty.call(item, "closable")
            ? item.closable
            : tab != null && typeof tab.isClosable === "function" ? tab.isClosable() : true;

        if (typeof label !== "string" || label.length < 1) {
            label = id != null ? String(id) : "";
        }
        if (icon == null) {
            icon = "";
        }

        return {
            id,
            label,
            icon,
            closable
        };
    }

    getDefaultSpaceSelector() {
        return '[data-ym-role="tabs-list"]';
    }

}

class TabRecordRenderer {

    getVisualizeHtml(component, index, item) {
        if (item == null || item.tab == null || typeof item.tab.getHtml !== "function") {
            return "";
        }

        let html = item.tab.getHtml();
        if (html == null || typeof html.get !== "function") {
            return "";
        }

        return html.get();
    }

}
