import ComponentUI from "./ComponentUI";
import container from '../html/tab-container-container.html';
import SelectedInstrumentsModel from "../SelectedInstrumentsModel";
import DefaultTebContainerModel from "../DefaultTebContainerModel";
import PopUpMenu from "../PopUpMenu";
import MenuItem from "../MenuItem";
import FleetinglyMenuManager from "../FleetinglyMenuManager";
import IconButton from "../IconButton";
import $ from "../../utils/DOMUtils.js";
import {traceLifecycleLocal} from "../../bus/BusTrace";
import {TABBED_UI_WORKSPACE_INTENT_DROPPED, WORKSPACE_INTENTS} from "../WorkspaceIntentNames";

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
        component.html = $(container).attr('id', component.getID());
    }

    reorderTabs(tabbedPane, orderedTabs) {
        if (typeof document === 'undefined') {
            return false;
        }
        if (tabbedPane == null || !Array.isArray(orderedTabs)) {
            return false;
        }
        if (typeof tabbedPane.getID !== 'function' || typeof tabbedPane.getSelectorOfTabSpace !== 'function') {
            return false;
        }

        let root = document.querySelector('#' + tabbedPane.getID() + ' ' + tabbedPane.getSelectorOfTabSpace());
        if (root == null) {
            return false;
        }

        let max = orderedTabs.length;
        for (let i = 0; i < max; i++) {
            let tab = orderedTabs[i];
            if (tab == null || typeof tab.getID !== 'function') {
                continue;
            }
            let tabElement = document.getElementById(tab.getID());
            if (tabElement != null) {
                root.appendChild(tabElement);
            }
        }

        return true;
    }

    createModel(component) {
        return new SelectedInstrumentsModel();
    }

    createTabsModel(component) {
        return new DefaultTebContainerModel();
    }

    createRenderer(component) {
        return new TabRecordRenderer();
    }

    resolveOwnerTabbedPane(component) {
        if (component == null || typeof component.getParent !== 'function') {
            return null;
        }
        let parent = component.getParent();
        if (parent == null || typeof parent.getTabContainer !== 'function') {
            return null;
        }
        if (parent.getTabContainer() !== component) {
            return null;
        }
        return parent;
    }

    executeHandle(e) {
        let ui = e != null && e.data != null ? e.data.ui : null;
        let id = $(e.currentTarget).attr('id');

        let component = e.data.component;
        let ownerTabbedPane = ui != null ? ui.resolveOwnerTabbedPane(component) : null;
        if (ownerTabbedPane != null) {
            return ui.handleActionTabForTabbedPane({
                currentTarget: e.currentTarget,
                data: {
                    component: ownerTabbedPane
                }
            });
        }

        let model = component.getModel();
        if (model == null || typeof model.getIndexOf !== 'function' || typeof model.getItemAt !== 'function') {
            return true;
        }

        let idx = model.getIndexOf(id);
        if (idx === -1) {
            return true;
        }

        let selModel = component.getSelectedModel();
        if (selModel == null || typeof selModel.isDisabled !== 'function' || typeof selModel.getSelectedIndex !== 'function') {
            return true;
        }

        let item = model.getItemAt(idx);
        let itemId = item != null ? item.id : null;

        if (selModel.isDisabled(idx) || (itemId != null && selModel.isDisabled(itemId))) {
            return true;
        }

        if (selModel.getSelectedIndex() === idx) {
            return true;
        }

        if (typeof selModel.setSelectedIndex === 'function') {
            selModel.setSelectedIndex(idx);
        }
        return true;
    }

    handleActionListTab(e) {
        if (e && typeof e.preventDefault === 'function') {
            e.preventDefault();
        }

        let ui = e.data.ui;
        let tabContainer = e.data.component;
        let ownerTabbedPane = ui.resolveOwnerTabbedPane(tabContainer);
        if (ownerTabbedPane != null) {
            return ui.handleActionListTabForTabbedPane({
                currentTarget: e.currentTarget,
                target: e.target,
                preventDefault: typeof e.preventDefault === 'function'
                    ? e.preventDefault.bind(e)
                    : null,
                data: {
                    component: ownerTabbedPane
                }
            });
        }
        let activePopup = ui.listPopupState.get(tabContainer);
        if (activePopup && activePopup.popup && activePopup.popup.isVisible()) {
            ui.closeListPopup(tabContainer);
            return true;
        }

        ui.closeListPopup(tabContainer);
        let model = tabContainer.getModel();
        if (model == null || typeof model.getCount !== 'function' || typeof model.getItemAt !== 'function') {
            return true;
        }

        let len = model.getCount();
        if (len < 1) {
            return true;
        }

        let handle = {
            actionPerformed(event) {
                let command = event.getActionCommand();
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
            let tabItem = model.getItemAt(i);
            let descriptor = this.toPopupDescriptor(tabItem);
            if (descriptor.id == null) {
                continue;
            }

            let menuItem = new MenuItem();
            menuItem.setLabel(descriptor.label);
            menuItem.setIcon(descriptor.icon);
            let command = descriptor.id;

            menuItem.setActionCommand('select#' + command);
            menuItem.addActionListener(handle);

            let close = null;
            if (descriptor.closable !== false) {
                close = new IconButton();
                close.setActionCommand('close#' + command);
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
        return true;
    }

    htmlInserted(component) {
        if (this.resolveOwnerTabbedPane(component) != null) {
            return;
        }
        let id = "#" + component.getID();
        $(id + ' .cmln-tabs').on('click', '.cmln-tab', {component: component, ui: this}, this.executeHandle);
        $(id).on('mousedown', '.cmln-tabs-list-button', {component: component, ui: this}, this.handleActionListTab);
    }

    htmlRemoved(component) {
        if (this.resolveOwnerTabbedPane(component) != null) {
            return;
        }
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
        if (model == null || typeof model.getCount !== 'function' || typeof model.getItemAt !== 'function') {
            return;
        }

        let selectedModel = component.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.getSelectedIndex !== 'function') {
            return;
        }

        let ownerTabbedPane = this.resolveOwnerTabbedPane(component);
        if (ownerTabbedPane != null) {
            this.transformOwnedByTabbedPane(component, ownerTabbedPane, model, selectedModel);
            return;
        }

        let compHtml = component.getHtml();
        if (compHtml == null) {
            return;
        }
        let renderer = component.getRenderer();
        if (renderer == null || typeof renderer.getVisualizeHtml !== 'function') {
            return;
        }

        let max = model.getCount();
        let html = [];
        for (let i = 0; i < max; i++) {
            let item = model.getItemAt(i);
            let idx = selectedModel.getSelectedIndex();
            let isSelected = i === idx;
            let currentHtml = renderer.getVisualizeHtml(component, i, item, isSelected);
            html.push(currentHtml);
        }

        let htmlContainer = $(compHtml).find(component.getSpaceSelector());
        if (htmlContainer) {
            htmlContainer.empty();
            for (let i = 0; i < html.length; i++) {
                htmlContainer.append(html[i]);
            }
        }
    }

    transformOwnedByTabbedPane(component, tabbedPane, model, selectedModel) {
        let compHtml = component.getHtml();
        if (compHtml == null) {
            return;
        }

        let htmlContainer = $(compHtml).find(component.getSpaceSelector());
        if (htmlContainer == null || typeof htmlContainer.get !== 'function') {
            return;
        }

        let root = htmlContainer.get();
        if (!(root instanceof Element)) {
            return;
        }

        let max = model.getCount();
        let orderedTabIds = [];

        for (let i = 0; i < max; i++) {
            let item = model.getItemAt(i);
            let tab = item != null && item.tab != null ? item.tab : null;
            if (tab == null && item != null && typeof item.id === 'string' && typeof tabbedPane.getTabById === 'function') {
                tab = tabbedPane.getTabById(item.id);
            }
            if (tab == null || typeof tab.getID !== 'function') {
                continue;
            }

            let tabId = tab.getID();
            orderedTabIds.push(tabId);

            if (typeof tab.setSelected === 'function') {
                tab.setSelected(selectedModel.getSelectedIndex() === i);
            }

            let tabElement = document.getElementById(tabId);
            if (tabElement == null && typeof tab.getHtml === 'function') {
                let tabHtml = tab.getHtml();
                if (tabHtml != null && typeof tabHtml.get === 'function') {
                    tabElement = tabHtml.get();
                }
            }
            if (tabElement instanceof Element) {
                root.appendChild(tabElement);
            }
        }

        let remove = [];
        let children = root.children;
        let childCount = children.length;
        for (let i = 0; i < childCount; i++) {
            let child = children[i];
            if (!(child instanceof Element)) {
                continue;
            }
            let id = child.getAttribute('id');
            if (typeof id === 'string' && id.length > 0 && orderedTabIds.indexOf(id) === -1) {
                remove.push(child);
            }
        }

        let removeCount = remove.length;
        for (let i = 0; i < removeCount; i++) {
            remove[i].remove();
        }
    }

    toPopupDescriptor(item) {
        let tab = item != null && item.tab != null ? item.tab : null;
        let id = item != null && typeof item.id === "string" && item.id.length > 0
            ? item.id
            : tab != null && typeof tab.getID === "function" ? tab.getID() : null;
        let label = item != null && typeof item.label === "string" && item.label.length > 0
            ? item.label
            : tab != null && typeof tab.getLabel === "function" ? tab.getLabel() : null;
        let icon = item != null && Object.prototype.hasOwnProperty.call(item, 'icon')
            ? item.icon
            : tab != null && typeof tab.getIcon === "function" ? tab.getIcon() : '';
        let closable = tab != null && typeof tab.isClosable === "function"
            ? tab.isClosable()
            : item != null && Object.prototype.hasOwnProperty.call(item, 'closable') ? item.closable : true;

        if (typeof label !== "string" || label.length < 1) {
            label = id != null ? String(id) : '';
        }

        if (icon == null) {
            icon = '';
        }

        return {
            id,
            label,
            icon,
            closable
        };
    }

    getTabDescriptorsForUI(tabbedPane) {
        if (typeof tabbedPane.getTabDescriptors === 'function') {
            let descriptors = tabbedPane.getTabDescriptors();
            if (Array.isArray(descriptors)) {
                return descriptors;
            }
        }

        let tabs = typeof tabbedPane.getTabs === 'function' ? tabbedPane.getTabs() : [];
        let selectedIndex = -1;
        if (typeof tabbedPane.getSelectedModel === 'function') {
            let selectedModel = tabbedPane.getSelectedModel();
            if (selectedModel != null && typeof selectedModel.getSelectedIndex === 'function') {
                selectedIndex = selectedModel.getSelectedIndex();
            }
        }

        return tabs.map((tab, index) => {
            let contextId = typeof tab.getID === 'function' ? tab.getID() : null;
            let label = typeof tab.getLabel === 'function' ? tab.getLabel() : String(contextId);
            let icon = typeof tab.getIcon === 'function' ? tab.getIcon() : null;
            let disabled = typeof tab.isEnable === 'function' ? !tab.isEnable() : false;
            return {
                contextId: contextId,
                label: label,
                icon: icon,
                active: index === selectedIndex,
                disabled: disabled,
                closable: true
            };
        });
    }

    getSelectedContextIdForUI(tabbedPane) {
        if (typeof tabbedPane.getSelectedTabContextId === 'function') {
            return tabbedPane.getSelectedTabContextId();
        }

        let tabs = typeof tabbedPane.getTabs === 'function' ? tabbedPane.getTabs() : [];
        if (typeof tabbedPane.getSelectedModel !== 'function') {
            return null;
        }

        let selectedModel = tabbedPane.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.getSelectedIndex !== 'function') {
            return null;
        }

        let index = selectedModel.getSelectedIndex();
        if (index < 0 || index >= tabs.length) {
            return null;
        }

        return tabs[index].getID();
    }

    selectContextLocal(tabbedPane, contextId) {
        if (typeof contextId !== 'string' || contextId.length < 1) {
            return false;
        }

        if (typeof tabbedPane.selectWorkspaceContext === 'function') {
            return tabbedPane.selectWorkspaceContext(contextId);
        }

        let tabs = typeof tabbedPane.getTabs === 'function' ? tabbedPane.getTabs() : [];
        let index = tabs.findIndex((tab) => tab.getID() === contextId);
        if (index === -1 || typeof tabbedPane.getSelectedModel !== 'function') {
            return false;
        }

        let selectedModel = tabbedPane.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.setSelectedIndex !== 'function') {
            return false;
        }

        selectedModel.setSelectedIndex(index);
        return true;
    }

    closeContextLocal(tabbedPane, contextId) {
        if (typeof contextId !== 'string' || contextId.length < 1) {
            return false;
        }

        if (typeof tabbedPane.closeWorkspaceContext === 'function') {
            return tabbedPane.closeWorkspaceContext(contextId) != null;
        }

        let tabs = typeof tabbedPane.getTabs === 'function' ? tabbedPane.getTabs() : [];
        let index = tabs.findIndex((tab) => tab.getID() === contextId);
        if (index === -1 || typeof tabbedPane.removeComponentAt !== 'function') {
            return false;
        }

        let selectedModel = typeof tabbedPane.getSelectedModel === 'function' ? tabbedPane.getSelectedModel() : null;
        let selectedIndex = selectedModel != null && typeof selectedModel.getSelectedIndex === 'function'
            ? selectedModel.getSelectedIndex()
            : -1;
        let removed = tabbedPane.removeComponentAt(index);
        if (removed == null) {
            return false;
        }

        if (selectedModel != null) {
            let nextTabs = typeof tabbedPane.getTabs === 'function' ? tabbedPane.getTabs() : [];
            if (nextTabs.length === 0) {
                if (typeof selectedModel.clearSelection === 'function') {
                    selectedModel.clearSelection();
                }
            } else if (selectedIndex === index && typeof selectedModel.setSelectedIndex === 'function') {
                let nextIndex = index >= nextTabs.length ? nextTabs.length - 1 : index;
                selectedModel.setSelectedIndex(nextIndex);
            } else if (selectedIndex > index && typeof selectedModel.setSelectedIndex === 'function') {
                selectedModel.setSelectedIndex(selectedIndex - 1);
            }
        }

        return true;
    }

    closeActiveContextLocal(tabbedPane) {
        let activeContextId = this.getSelectedContextIdForUI(tabbedPane);
        if (activeContextId == null) {
            return false;
        }
        return this.closeContextLocal(tabbedPane, activeContextId);
    }

    dispatchCloseIntent(tabbedPane, contextId) {
        let activeContextId = this.getSelectedContextIdForUI(tabbedPane);

        let intentName = activeContextId === contextId
            ? WORKSPACE_INTENTS.CLOSE_ACTIVE_CONTEXT
            : WORKSPACE_INTENTS.CLOSE_CONTEXT;

        let meta = intentName === WORKSPACE_INTENTS.CLOSE_ACTIVE_CONTEXT
            ? {}
            : {contextId: contextId};

        return this.dispatchWorkspaceIntent(tabbedPane, intentName, meta);
    }

    dispatchWorkspaceIntent(tabbedPane, intentName, meta) {
        let sender = tabbedPane && typeof tabbedPane.getSender === 'function'
            ? tabbedPane.getSender()
            : null;

        if (!sender || typeof sender.sendMessage !== 'function') {
            let executed = this.dispatchWorkspaceIntentLocal(tabbedPane, intentName, meta || {});
            if (executed) {
                return true;
            }
            traceLifecycleLocal(TABBED_UI_WORKSPACE_INTENT_DROPPED, {
                pluginName: tabbedPane && typeof tabbedPane.getName === 'function' ? tabbedPane.getName() : null,
                intentName: intentName,
                meta: meta || {},
                reason: 'sender_unavailable'
            });
            if (typeof console !== 'undefined' && typeof console.error === 'function') {
                console.error('[TabContainerUI] sender is unavailable for workspace intent', intentName, meta || {});
            }
            return false;
        }

        sender.sendMessage({
            head: 'job',
            body: {
                name: intentName,
                meta: meta || {},
                priority: 1
            }
        });
        return true;
    }

    dispatchWorkspaceIntentLocal(tabbedPane, intentName, meta) {
        if (intentName === WORKSPACE_INTENTS.SELECT_CONTEXT) {
            return this.selectContextLocal(tabbedPane, meta.contextId);
        }
        if (intentName === WORKSPACE_INTENTS.CLOSE_CONTEXT) {
            return this.closeContextLocal(tabbedPane, meta.contextId);
        }
        if (intentName === WORKSPACE_INTENTS.CLOSE_ACTIVE_CONTEXT) {
            return this.closeActiveContextLocal(tabbedPane);
        }
        return false;
    }

    handleActionTabForTabbedPane(event) {
        let target = event.currentTarget;
        let contextId = $(target).attr('id');
        let tabbedPane = event.data.component;
        return this.dispatchWorkspaceIntent(
            tabbedPane,
            WORKSPACE_INTENTS.SELECT_CONTEXT,
            {contextId: contextId}
        );
    }

    handleActionListTabForTabbedPane(event) {
        if (event && typeof event.preventDefault === 'function') {
            event.preventDefault();
        }

        let tabbedPane = event.data.component;
        let activePopup = this.listPopupState.get(tabbedPane);
        if (activePopup && activePopup.popup && activePopup.popup.isVisible()) {
            this.closeListPopup(tabbedPane);
            return true;
        }

        this.closeListPopup(tabbedPane);
        let tabDescriptors = this.getTabDescriptorsForUI(tabbedPane);
        let len = tabDescriptors.length;
        if (len < 1) {
            return true;
        }

        let handle = {
            actionPerformed: (actionEvent) => {
                let command = actionEvent.getActionCommand();
                let paramCommand = command.split('#');

                if (paramCommand[0] === 'close') {
                    let id = paramCommand[1];
                    this.dispatchCloseIntent(tabbedPane, id);
                    this.closeListPopup(tabbedPane);
                    return;
                }

                if (paramCommand[0] === 'select') {
                    let contextId = paramCommand[1];
                    this.dispatchWorkspaceIntent(
                        tabbedPane,
                        WORKSPACE_INTENTS.SELECT_CONTEXT,
                        {contextId: contextId}
                    );
                    this.closeListPopup(tabbedPane);
                }
            }
        };

        let popup = new PopUpMenu();
        $(popup.getHtml()).attr('tabindex', '-1');

        let menuManager = new FleetinglyMenuManager();
        menuManager.setComponent(popup);
        let popupItems = [];
        for (let i = 0; i < len; i++) {
            let descriptor = tabDescriptors[i];
            if (!descriptor || descriptor.contextId == null) {
                continue;
            }

            let menuItem = new MenuItem();
            let label = typeof descriptor.label === 'string' && descriptor.label.length > 0
                ? descriptor.label
                : String(descriptor.contextId);
            let icon = descriptor.icon == null ? '' : descriptor.icon;
            let command = String(descriptor.contextId);

            menuItem.setLabel(label);
            menuItem.setIcon(icon);
            menuItem.setEnable(!descriptor.disabled);
            menuItem.setSelected(!!descriptor.active);
            menuItem.setActionCommand('select#' + command);
            menuItem.addActionListener(handle);

            let close = null;
            if (descriptor.closable !== false) {
                close = new IconButton();
                close.setActionCommand('close#' + command);
                close.addActionListener(handle);
            }

            popup.add(menuItem);
            popupItems.push({menuItem, close});
        }

        if (popupItems.length === 0) {
            menuManager.setComponent(null);
            return true;
        }

        this.listPopupState.set(tabbedPane, {
            popup,
            handle,
            items: popupItems
        });

        let target = event.currentTarget;
        let rectTarget = target.getBoundingClientRect();
        popup.setLocation(-99999, -99999);
        popup.setVisible(true);

        let popupElement = document.getElementById(popup.getID());
        let rect = popupElement.getBoundingClientRect();
        popup.setLocation(rectTarget.right - rect.width, rectTarget.bottom);
        this.attachPopupItemControls(popupItems);
        let popupHtml = popup.getHtml();
        if (popupHtml) {
            $(popupHtml).focus();
        }

        let outsideHandler = (domEvent) => {
            let target = domEvent.target instanceof Element
                ? domEvent.target
                : domEvent.target && domEvent.target.parentElement;

            if (!target) {
                return;
            }

            let trigger = event.currentTarget;
            if (trigger instanceof Element && (target === trigger || trigger.contains(target))) {
                return;
            }

            let popupElement = document.getElementById(popup.getID());
            if (popupElement != null && popupElement.contains(target)) {
                return;
            }

            this.closeListPopup(tabbedPane);
        };

        document.addEventListener('mousedown', outsideHandler, true);
        let state = this.listPopupState.get(tabbedPane);
        if (state) {
            state.outsideHandler = outsideHandler;
        }
        return true;
    }

    syncSelectionForTabbedPane(tabbedPane) {
        if (tabbedPane == null) {
            return false;
        }

        if (typeof tabbedPane.transform === 'function') {
            tabbedPane.transform(tabbedPane);
        }

        let activeContextId = this.getSelectedContextIdForUI(tabbedPane);
        let tabs = typeof tabbedPane.getTabs === 'function' ? tabbedPane.getTabs() : [];
        let max = tabs.length;
        for (let i = 0; i < max; i++) {
            let tab = tabs[i];
            if (tab != null && typeof tab.setSelected === 'function' && typeof tab.getID === 'function') {
                tab.setSelected(tab.getID() === activeContextId);
            }
        }

        return true;
    }

    getDefaultSpaceSelector(component) {
        return '.cmln-tabs';
    }
}

class TabRecordRenderer {

    getVisualizeHtml(component, index, item, isSelected) {
        if (item == null || item.tab == null || typeof item.tab.getHtml !== 'function') {
            return '';
        }

        let html = item.tab.getHtml();
        if (html == null || typeof html.clone !== 'function') {
            return '';
        }

        return html.clone();
    }

}
