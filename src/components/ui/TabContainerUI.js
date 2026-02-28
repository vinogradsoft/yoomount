import ComponentUI from "./ComponentUI";
import container from '../html/tab-container-container.html';
import SelectedInstrumentsModel from "../SelectedInstrumentsModel";
import PopUpMenu from "../PopUpMenu";
import MenuItem from "../MenuItem";
import FleetinglyMenuManager from "../FleetinglyMenuManager";
import IconButton from "../IconButton";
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
        let selModel = component.getSelectedModel();
        if (selModel == null) {
            selModel = this.createModel(component);
            component.setSelectedModel(selModel);
        }
    }

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
    }

    createModel(component) {
        return new SelectedInstrumentsModel();
    }

    executeHandle(e) {
        let id = $(e.currentTarget).attr('id');

        let component = e.data.component;
        let model = component.getModel();
        let idx = model.getIndexOf(id);
        let selModel = component.getSelectedModel();

        if (selModel.isDisabled(idx)) {
            return true;
        }

        if (selModel.getSelectedIndex() === idx) {
            return true;
        }

        selModel.setSelectedIndex(idx);
    }

    handleActionListTab(e) {
        if (e && typeof e.preventDefault === 'function') {
            e.preventDefault();
        }

        let ui = e.data.ui;
        var tabContainer = e.data.component;
        let activePopup = ui.listPopupState.get(tabContainer);
        if (activePopup && activePopup.popup && activePopup.popup.isVisible()) {
            ui.closeListPopup(tabContainer);
            return true;
        }

        ui.closeListPopup(tabContainer);
        let model = tabContainer.getModel();
        let len = model.getCount();

        if (len < 1) {
            return true;
        }

        let handle = {
            actionPerformed: function (e) {
                let command = e.getActionCommand();
                let paramCommand = command.split('#');

                if (paramCommand[0] === 'close') {
                    let id = paramCommand[1];

                    tabContainer.removeItemOf(id);
                    ui.closeListPopup(tabContainer);
                    return;
                }

                if (paramCommand[0] === 'select') {
                    let index = tabContainer.getModel().getIndexOf(paramCommand[1]);
                    tabContainer.setSelected(index);
                    ui.closeListPopup(tabContainer);
                }
            }
        };

        let popup = new PopUpMenu();
        $(popup.getHtml()).attr('tabindex', '-1');

        let menuManager = new FleetinglyMenuManager();
        menuManager.setComponent(popup);
        let popupItems = [];
        for (let i = 0; i < len; i++) {
            let menuItem = new MenuItem();
            let tabItem = model.getItemAt(i);
            menuItem.setLabel(tabItem.label);

            let close = new IconButton();

            menuItem.setIcon(tabItem.icon);
            let command = tabItem.id;

            close.setActionCommand('close#' + command);
            menuItem.setActionCommand('select#' + command);

            menuItem.addActionListener(handle);
            close.addActionListener(handle);

            popup.add(menuItem);
            popupItems.push({menuItem, close});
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

            let popupElement = document.getElementById(popup.getID());
            if (popupElement != null && popupElement.contains(target)) {
                return;
            }

            ui.closeListPopup(tabContainer);
        };

        document.addEventListener('mousedown', outsideHandler, true);
        let state = ui.listPopupState.get(tabContainer);
        if (state) {
            state.outsideHandler = outsideHandler;
        }
    }

    htmlInserted(component) {
        let id = "#" + component.getID();
        $(id + ' .cmln-tabs').on('click', '.cmln-tab', {component: component}, this.executeHandle);
        $(id).on('mousedown', '.cmln-tabs-list-button', {component: component, ui: this}, this.handleActionListTab);
    }

    htmlRemoved(component) {
        this.closeListPopup(component);
        let id = '#' + component.getID();
        $(id + ' .cmln-tabs').off('click', '.cmln-tab', this.executeHandle);
        $(id).off('mousedown', '.cmln-tabs-list-button', this.handleActionListTab);
    }

    closeListPopup(component) {
        let state = this.listPopupState.get(component);
        if (!state) {
            return false;
        }

        if (typeof document !== 'undefined' && typeof state.outsideHandler === 'function') {
            document.removeEventListener('mousedown', state.outsideHandler, true);
        }

        let items = state.items || [];
        let handle = state.handle;
        for (let i = 0; i < items.length; i++) {
            let item = items[i];
            item.menuItem.removeActionListener(handle);
            item.close.removeActionListener(handle);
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

        let max = items.length;
        for (let i = 0; i < max; i++) {
            let item = items[i];
            if (item == null || item.close == null) {
                continue;
            }
            if (item.close.getParent() === item.menuItem) {
                continue;
            }
            item.menuItem.addTo('info', item.close);
        }
    }

    transform(component) {
        let model = component.getModel();

        if (model == null) {
            return;
        }

        let selectedModel = component.selectedModel;
        let compHtml = component.getHtml();

        let renderer = component.getRenderer();
        let max = model.getCount();
        let html = [];
        for (let i = 0; i < max; i++) {
            let item = model.getItemAt(i);
            let idx = selectedModel.getSelectedIndex();

            let isSelected = false;
            if (i === idx) {
                isSelected = true;
            }

            let h = renderer.getVisualizeHtml(component, i, item, isSelected);
            html.push(h);
        }
        let container = $(compHtml).find(component.getSpaceSelector());
        if (container) {
            container.empty();
            for (let el of html) {
                container.append(el);
            }
        }
    }

    getDefaultSpaceSelector(component) {
        return '.cmln-tabs';
    }
}
