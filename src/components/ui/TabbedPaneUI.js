import ComponentUI from "./ComponentUI";
import SelectedInstrumentsModel from "../SelectedInstrumentsModel";
import container from '../html/tabbed-pane-container.html';
import DataManager from "../DataManager";
import MemoryDataManager from "../MemoryDataManager";
import EditorManager from "../EditorManager";
import DnDDomBridge from "../../dnd/DnDDomBridge";
import $ from "../../utils/DOMUtils.js";
import Tab from "../Tab";
import TabContainer from "../TabContainer";
import PopUpMenu from "../PopUpMenu";
import MenuItem from "../MenuItem";
import FleetinglyMenuManager from "../FleetinglyMenuManager";
import IconButton from "../IconButton";
import {traceLifecycleLocal} from "../../bus/BusTrace";
import {TABBED_UI_WORKSPACE_INTENT_DROPPED, WORKSPACE_INTENTS} from "../WorkspaceIntentNames";


export default class TabbedPaneUI extends ComponentUI {

    constructor(component) {
        super();
        this.tabbedPane = component;
        this.panelPluginHandler = new TabbedPluginHandler();
        this.defaultEditors = new WeakMap();
        this.createdEditorManagers = new WeakSet();
        this.dndBridge = new DnDDomBridge();
        this.listPopupState = new WeakMap();
    }

    static createUi(component) {
        return new TabbedPaneUI(component);
    }

    resolveDropTargetElement(component) {
        let selector = component.getSelectorOfEditorSpace();
        let documentElement = document.querySelector('#' + component.getID() + ' ' + selector);
        if (documentElement != null) {
            return documentElement;
        }

        let html = component.getHtml();
        if (html != null && typeof html.get === 'function') {
            let root = html.get();
            if (root != null && typeof root.querySelector === 'function') {
                return root.querySelector(selector);
            }
        }

        return null;
    }

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
    }

    htmlInserted(component) {
        let target = this.resolveDropTargetElement(component);
        if (target != null) {
            this.dndBridge.attachTarget(target, component);
        }
        let id = '#' + component.getID();
        let tabSpace = component.getSelectorOfTabSpace();
        let tabListSpace = component.getSelectorOfTabListSpace();
        $(id + ' ' + tabSpace).on('click', '.cmln-tab', {component: component, ui: this}, this.handleActionTab);
        $(id).on('mousedown', tabListSpace, {component: component, ui: this}, this.handleActionListTab);
    }

    htmlRemoved(component) {
        this.closeListPopup(component);
        let target = this.resolveDropTargetElement(component);
        if (target != null) {
            this.dndBridge.detachTarget(target);
        }
        let id = '#' + component.getID();
        let tabSpace = component.getSelectorOfTabSpace();
        let tabListSpace = component.getSelectorOfTabListSpace();
        $(id + ' ' + tabSpace).off('click', '.cmln-tab', this.handleActionTab);
        $(id).off('mousedown', tabListSpace, this.handleActionListTab);
    }

    closeListPopup(tabbedPane) {
        let state = this.listPopupState.get(tabbedPane);
        if (!state) {
            return false;
        }

        if (typeof document !== 'undefined' && typeof state.outsideHandler === 'function') {
            document.removeEventListener('mousedown', state.outsideHandler, true);
        }

        let items = state.items || [];
        let handle = state.handle;
        let max = items.length;
        for (let i = 0; i < max; i++) {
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

        this.listPopupState.delete(tabbedPane);
        return true;
    }

    ensureTabContainerHtml(component, tabContainer) {
        if (component == null || tabContainer == null) {
            return false;
        }
        if (typeof component.getHtml !== 'function' || typeof tabContainer.getHtml !== 'function') {
            return false;
        }
        let root = component.getHtml();
        if (root == null || typeof root.find !== 'function') {
            return false;
        }
        let tabContainerId = typeof tabContainer.getID === 'function' ? tabContainer.getID() : null;
        if (typeof tabContainerId === 'string' && tabContainerId.length > 0) {
            let existing = root.find('#' + tabContainerId);
            if (existing != null) {
                return true;
            }
        }
        let host = root.find('.cmln-tab-container');
        let tabContainerHtml = tabContainer.getHtml();
        if (host == null || tabContainerHtml == null || typeof host.append !== 'function') {
            return false;
        }
        host.append(tabContainerHtml);
        return true;
    }

    getTabDescriptorsForUI(tabbedPane) {
        if (typeof tabbedPane.getTabDescriptors === 'function') {
            let descriptors = tabbedPane.getTabDescriptors();
            if (Array.isArray(descriptors)) {
                return descriptors
                    .map((item) => this.toPopupDescriptor(item))
                    .filter((item) => item.contextId != null);
            }
        }

        let tabs = typeof tabbedPane.getTabs === 'function' ? tabbedPane.getTabs() : [];
        let selectedContextId = this.getSelectedContextIdForUI(tabbedPane);

        return tabs.map((tab) => {
            let contextId = typeof tab.getID === 'function' ? tab.getID() : null;
            let label = typeof tab.getLabel === 'function' ? tab.getLabel() : String(contextId);
            let icon = typeof tab.getIcon === 'function' ? tab.getIcon() : null;
            let disabled = typeof tab.isEnable === 'function' ? !tab.isEnable() : false;
            let closable = typeof tab.isClosable === 'function' ? tab.isClosable() : true;
            return {
                contextId: contextId,
                label: label,
                icon: icon,
                active: contextId === selectedContextId,
                disabled: disabled,
                closable: closable
            };
        });
    }

    getSelectedContextIdForUI(tabbedPane) {
        if (typeof tabbedPane.getSelectedTabContextId === 'function') {
            return tabbedPane.getSelectedTabContextId();
        }
        if (typeof tabbedPane.getSelectedTabId === 'function') {
            return tabbedPane.getSelectedTabId();
        }

        if (typeof tabbedPane.getSelectedModel !== 'function') {
            return null;
        }

        let selectedModel = tabbedPane.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.getSelectedIndex !== 'function') {
            return null;
        }

        let tabs = typeof tabbedPane.getTabs === 'function' ? tabbedPane.getTabs() : [];
        let index = selectedModel.getSelectedIndex();
        if (!Number.isInteger(index) || index < 0 || index >= tabs.length) {
            return null;
        }

        let tab = tabs[index];
        return tab != null && typeof tab.getID === 'function' ? tab.getID() : null;
    }

    selectContextLocal(tabbedPane, contextId) {
        if (typeof contextId !== 'string' || contextId.length < 1) {
            return false;
        }

        if (typeof tabbedPane.selectWorkspaceContext === 'function') {
            return tabbedPane.selectWorkspaceContext(contextId);
        }
        if (typeof tabbedPane.selectTabById === 'function') {
            return tabbedPane.selectTabById(contextId);
        }

        let tabs = typeof tabbedPane.getTabs === 'function' ? tabbedPane.getTabs() : [];
        let index = tabs.findIndex((tab) => tab != null && typeof tab.getID === 'function' && tab.getID() === contextId);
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
        if (typeof tabbedPane.removeTabById === 'function') {
            return tabbedPane.removeTabById(contextId) != null;
        }

        let tabs = typeof tabbedPane.getTabs === 'function' ? tabbedPane.getTabs() : [];
        let index = tabs.findIndex((tab) => tab != null && typeof tab.getID === 'function' && tab.getID() === contextId);
        if (index === -1 || typeof tabbedPane.removeComponentAt !== 'function') {
            return false;
        }

        return tabbedPane.removeComponentAt(index) != null;
    }

    closeActiveContextLocal(tabbedPane) {
        let activeContextId = this.getSelectedContextIdForUI(tabbedPane);
        if (activeContextId == null) {
            return false;
        }
        return this.closeContextLocal(tabbedPane, activeContextId);
    }

    handleActionListTab(e) {
        if (e && typeof e.preventDefault === 'function') {
            e.preventDefault();
        }

        let ui = e != null && e.data != null ? e.data.ui : null;
        let tabbedPane = e != null && e.data != null ? e.data.component : null;
        if (ui == null || tabbedPane == null) {
            return true;
        }

        let activePopup = ui.listPopupState.get(tabbedPane);
        if (activePopup && activePopup.popup && activePopup.popup.isVisible()) {
            ui.closeListPopup(tabbedPane);
            return true;
        }

        ui.closeListPopup(tabbedPane);
        let tabDescriptors = ui.getTabDescriptorsForUI(tabbedPane);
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
                    ui.dispatchCloseIntent(tabbedPane, id);
                    ui.closeListPopup(tabbedPane);
                    return;
                }

                if (paramCommand[0] === 'select') {
                    let contextId = paramCommand[1];
                    ui.dispatchWorkspaceIntent(
                        tabbedPane,
                        WORKSPACE_INTENTS.SELECT_CONTEXT,
                        {contextId: contextId}
                    );
                    ui.closeListPopup(tabbedPane);
                }
            }
        };

        let popup = new PopUpMenu();
        $(popup.getHtml()).attr('tabindex', '-1');

        let menuManager = new FleetinglyMenuManager();
        menuManager.setComponent(popup);
        let popupItems = [];
        for (let i = 0; i < len; i++) {
            let descriptor = ui.toPopupDescriptor(tabDescriptors[i]);
            if (descriptor.contextId == null) {
                continue;
            }

            let menuItem = new MenuItem();
            menuItem.setLabel(descriptor.label);
            menuItem.setIcon(descriptor.icon);
            menuItem.setEnable(!descriptor.disabled);
            menuItem.setSelected(!!descriptor.active);
            menuItem.setActionCommand('select#' + descriptor.contextId);
            menuItem.addActionListener(handle);

            let close = null;
            if (descriptor.closable !== false) {
                close = new IconButton();
                close.setActionCommand('close#' + descriptor.contextId);
                close.addActionListener(handle);
            }

            popup.add(menuItem);
            popupItems.push({menuItem, close});
        }

        if (popupItems.length === 0) {
            menuManager.setComponent(null);
            return true;
        }

        ui.listPopupState.set(tabbedPane, {
            popup,
            handle,
            items: popupItems
        });

        let target = e.currentTarget;
        let rectTarget = target.getBoundingClientRect();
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

        let outsideHandler = (domEvent) => {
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

            ui.closeListPopup(tabbedPane);
        };

        document.addEventListener('mousedown', outsideHandler, true);
        let state = ui.listPopupState.get(tabbedPane);
        if (state) {
            state.outsideHandler = outsideHandler;
        }
        return true;
    }

    handleActionTab(e) {
        let ui = e != null && e.data != null ? e.data.ui : null;
        let tabbedPane = e != null && e.data != null ? e.data.component : null;
        if (ui == null || tabbedPane == null) {
            return false;
        }
        let contextId = $(e.currentTarget).attr('id');
        return ui.dispatchWorkspaceIntent(
            tabbedPane,
            WORKSPACE_INTENTS.SELECT_CONTEXT,
            {contextId: contextId}
        );
    }

    transform(component) {

    }

    installUI(component) {
        component.addComponentChangeListener(this);
        component.addPropertyChangeListener(this.compHandler);
        component.addDocumentChangedListener(this.handler);
        let id = this.createId();
        component.setID('cmln-' + id);
        this.installListeners(component);
        component.setLayoutManager(this.layoutManager);
        component.setHierarchyManager(this.hierarchyManager);
        this.createHtml(component);
        this.installDefaults(component);
        this.installModels(component);
        component.addPropertyChangeListener(this);
        this.installManagers(component);
        if (component.visible) {
            component.fireComponentVisible();
        } else {
            component.fireComponentHide();
        }
        component.addComponentChangeListener(this.panelPluginHandler);
        component.addDocumentChangedListener(this.panelPluginHandler);
    }

    installManagers(component) {
        let manager = new DataManager(this);
        if (typeof component.setDataManager === 'function') {
            component.setDataManager(manager);
        }

        if (typeof component.getEditorManager === 'function'
            && component.getEditorManager() == null
            && typeof component.setEditorManager === 'function') {
            let editorManager = new EditorManager(component);
            component.setEditorManager(editorManager);
            this.createdEditorManagers.add(component);
        }

        this.defaultEditors.set(component, []);
    }

    createManager(component) {
        return new MemoryDataManager();
    }

    uninstallManagers(component) {
        let editors = this.defaultEditors.get(component) || [];
        for (let i = 0; i < editors.length; i++) {
            let editor = editors[i];
            if (typeof component.unregisterEditorView === 'function') {
                component.unregisterEditorView(editor.getType());
            }
            editor.dispose();
        }
        this.defaultEditors.delete(component);
        if (this.createdEditorManagers.has(component)
            && typeof component.getEditorManager === 'function'
            && component.getEditorManager() != null
            && typeof component.setEditorManager === 'function') {
            component.setEditorManager(null);
            this.createdEditorManagers.delete(component);
        }
        if (typeof component.setDataManager === 'function') {
            component.setDataManager(null);
        }
    }

    createModel(component) {
        return new SelectedInstrumentsModel();
    }

    installModels(component) {
        let selModel = component.getSelectedModel();
        if (selModel == null) {
            selModel = this.createModel(component);
            component.setSelectedModel(selModel);
        }
        if (selModel != null && typeof selModel.addStateChangedListener === 'function') {
            selModel.addStateChangedListener(this);
        }
    }

    uninstallUI(component) {
        this.closeListPopup(component);
        component.removeComponentChangeListener(this);
        component.removePropertyChangeListener(this.compHandler);
        component.removeDocumentChangedListener(this.handler);
        this.uninstallListeners(component);
        this.uninstallManagers(component);
        this.uninstallDefaults(component);
        component.removeComponentChangeListener(this.panelPluginHandler);
        component.removeDocumentChangedListener(this.panelPluginHandler);
    }

    installDefaults(component) {
        if (typeof component.getTabContainer !== 'function' || typeof component.setTabContainer !== 'function') {
            return;
        }

        let tabContainer = component.getTabContainer();
        if (tabContainer == null) {
            tabContainer = new TabContainer();
            component.setTabContainer(tabContainer);
            this.ensureTabContainerHtml(component, tabContainer);
            return;
        }

        component.setTabContainer(tabContainer);
        this.ensureTabContainerHtml(component, tabContainer);
        if (typeof component.getSelectedModel === 'function'
            && component.getSelectedModel() == null
            && typeof tabContainer.getSelectedModel === 'function') {
            component.setSelectedModel(tabContainer.getSelectedModel());
        }
    }

    uninstallDefaults(component) {
        if (typeof component.setTabContainer === 'function') {
            component.setTabContainer(null);
        }
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    getDefaultSelectorOfTabListSpace(component) {
        return '.cmln-tabs-list-button';
    }

    getDefaultSelectorOfTabSpace(component) {
        return '.cmln-tabs';
    }

    getDefaultSelectorOfEditorSpace(component) {
        return '.cmln-pane-container';
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'SELECTED_MODEL_CHANGED') {
            let oldModel = propertyEvent.getOldValue();
            if (oldModel != null && typeof oldModel.removeStateChangedListener === 'function') {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            if (newModel != null && typeof newModel.addStateChangedListener === 'function') {
                newModel.addStateChangedListener(this);
            }
        } else if (name === 'COMPONENT_ADDED') {
            let comp = propertyEvent.getNewValue();
            if (comp instanceof Tab) {
                comp.addActionListener(this);
                comp.setActionCommand(comp.getID());
            }
        } else if (name === 'COMPONENT_REMOVED') {
            let comp = propertyEvent.getNewValue();
            if (comp instanceof Tab) {
                comp.removeActionListener(this);
            }
        }
    }

    actionPerformed(event) {
        let id = event.getActionCommand();
        this.dispatchCloseIntent(this.tabbedPane, id);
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
                console.error('[TabbedPaneUI] sender is unavailable for workspace intent', intentName, meta || {});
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

    toPopupDescriptor(item) {
        let contextId = item != null && typeof item.contextId === 'string' && item.contextId.length > 0
            ? item.contextId
            : item != null && typeof item.id === 'string' && item.id.length > 0 ? item.id : null;
        let label = item != null && typeof item.label === 'string' && item.label.length > 0
            ? item.label
            : contextId != null ? String(contextId) : '';
        let icon = item != null && Object.prototype.hasOwnProperty.call(item, 'icon')
            ? item.icon
            : '';
        let disabled = item != null && item.disabled === true;
        let active = item != null && item.active === true;
        let closable = !(item != null && Object.prototype.hasOwnProperty.call(item, 'closable') && item.closable === false);
        if (icon == null) {
            icon = '';
        }
        return {
            contextId: contextId,
            label: label,
            icon: icon,
            disabled: disabled,
            active: active,
            closable: closable
        };
    }

    stateChanged(event) {
        if (this.tabbedPane != null && typeof this.tabbedPane.transform === 'function') {
            this.tabbedPane.transform(this.tabbedPane);
        }
    }
}

class TabbedPluginHandler {

    componentVisible(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let accept = this.checkAcceptBehavior(component, true, inserted, true);
        let subscribe = this.checkSubscribeBehavior(component, true, inserted, true);
        this.traceLifecycle(component, 'TABBED_UI_COMPONENT_VISIBLE', true, inserted, accept, subscribe);
        if (!inserted) {
            return;
        }
        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    componentHidden(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let accept = this.checkAcceptBehavior(component, false, inserted, true);
        let subscribe = this.checkSubscribeBehavior(component, false, inserted, true);
        this.traceLifecycle(component, 'TABBED_UI_COMPONENT_HIDDEN', false, inserted, accept, subscribe);
        if (!inserted) {
            return;
        }
        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    insert(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.checkAcceptBehavior(component, visible, true, true);
        let subscribe = this.checkSubscribeBehavior(component, visible, true, true);
        this.traceLifecycle(component, 'TABBED_UI_HTML_INSERTED', visible, true, accept, subscribe);
        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    remove(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.checkAcceptBehavior(component, visible, false, true);
        let subscribe = this.checkSubscribeBehavior(component, visible, false, true);
        this.traceLifecycle(component, 'TABBED_UI_HTML_REMOVED', visible, false, accept, subscribe);
        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    sendAccept(component, state) {
        if (component.getStateAccept() === state) {
            return;
        }
        component.setStateAccept(state);
        let sender = component.getSender();
        if (sender == null || typeof sender.sendMessage !== 'function') {
            return;
        }
        let job = this.buildJobAccept(component.getName(), state);
        sender.sendMessage(job);
    }

    sendSubscribe(component, state) {
        if (component.getStateSubscribe() === state) {
            return;
        }
        component.setStateSubscribe(state);
        let sender = component.getSender();
        if (sender == null || typeof sender.sendMessage !== 'function') {
            return;
        }
        let job = this.buildJobSubscribe(component.getName(), state);
        sender.sendMessage(job);
    }

    buildJobAccept(name, state) {
        return {
            head: 'job',
            body: {
                name: 'CHECK_BEHAVIOR_ACCEPT',
                meta: {
                    state: state,
                    name: name
                },
                priority: 1
            }
        };
    }

    buildJobSubscribe(name, state) {
        return {
            head: 'job',
            body: {
                name: 'CHECK_BEHAVIOR_SUBSCRIBE',
                meta: {
                    state: state,
                    name: name
                },
                priority: 1
            }
        };
    }

    checkAcceptBehavior(plugin, visible, inserted, inContainer) {
        if (!inserted) {
            return false;
        }
        return visible;
    }

    checkSubscribeBehavior(plugin, visible, inserted, inContainer) {
        if (!inserted) {
            return false;
        }
        return visible;
    }

    traceLifecycle(component, markerName, visible, inserted, accept, subscribe) {
        let componentId = typeof component.getID === 'function' ? component.getID() : undefined;
        let componentName = typeof component.getName === 'function' ? component.getName() : undefined;
        let stateAccept = typeof component.getStateAccept === 'function' ? component.getStateAccept() : undefined;
        let stateSubscribe = typeof component.getStateSubscribe === 'function' ? component.getStateSubscribe() : undefined;

        traceLifecycleLocal(markerName, {
            componentId: componentId,
            pluginName: componentName,
            visible: visible,
            inserted: inserted,
            inContainer: true,
            accept: accept,
            subscribe: subscribe,
            stateAccept: stateAccept,
            stateSubscribe: stateSubscribe
        });
    }
}
