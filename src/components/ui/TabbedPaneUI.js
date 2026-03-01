import ComponentUI from "./ComponentUI";
import SelectedInstrumentsModel from "../SelectedInstrumentsModel";
import container from '../html/tabbed-pane-container.html';
import DataManager from "../DataManager";
import MemoryDataManager from "../MemoryDataManager";
import EditorManager from "../EditorManager";
import PopUpMenu from "../PopUpMenu";
import MenuItem from "../MenuItem";
import IconButton from "../IconButton";
import FleetinglyMenuManager from "../FleetinglyMenuManager";
import WorkspaceDocumentEditor from "../WorkspaceDocumentEditor";
import DnDDomBridge from "../../dnd/DnDDomBridge";
import $ from "../../utils/DOMUtils.js";
import Tab from "../Tab";
import {traceLifecycleLocal} from "../../bus/BusTrace";
import {TABBED_UI_WORKSPACE_INTENT_DROPPED, WORKSPACE_INTENTS} from "../WorkspaceIntentNames";


export default class TabbedPaneUI extends ComponentUI {

    constructor(component) {
        super();
        this.tabbedPane = component;
        this.panelPluginHandler = new TabbedPluginHandler();
        this.listPopupState = new WeakMap();
        this.defaultEditors = new WeakMap();
        this.dndBridge = new DnDDomBridge();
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
        $("#" + component.getID() + ' .cmln-tabs').on('click', '.cmln-tab', {component: component, ui: this}, this.handleActionTab);
        $("#" + component.getID())
            .on('mousedown', '.cmln-tabs-list-button',
                {component: component, ui: this}, this.handleActionListTab);
        let target = this.resolveDropTargetElement(component);
        if (target != null) {
            this.dndBridge.attachTarget(target, component);
        }
    }

    htmlRemoved(component) {
        this.closeListPopup(component);
        $("#" + component.getID() + ' .cmln-tabs').off('click', '.cmln-tab', this.handleActionTab);
        $("#" + component.getID()).off('mousedown', '.cmln-tabs-list-button', this.handleActionListTab);
        let target = this.resolveDropTargetElement(component);
        if (target != null) {
            this.dndBridge.detachTarget(target);
        }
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

    handleActionListTab(e) {
        if (e && typeof e.preventDefault === 'function') {
            e.preventDefault();
        }

        let ui = e.data.ui;
        var tabbedPane = e.data.component;
        let activePopup = ui.listPopupState.get(tabbedPane);
        if (activePopup && activePopup.popup && activePopup.popup.isVisible()) {
            ui.closeListPopup(tabbedPane);
            return true;
        }

        ui.closeListPopup(tabbedPane);
        let tabDescriptors = tabbedPane.getTabDescriptors();
        let len = tabDescriptors.length;

        if (len < 1) {
            return true;
        }

        let handle = {
            actionPerformed: function (e) {
                let command = e.getActionCommand();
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

            ui.closeListPopup(tabbedPane);
        };

        document.addEventListener('mousedown', outsideHandler, true);
        let state = ui.listPopupState.get(tabbedPane);
        if (state) {
            state.outsideHandler = outsideHandler;
        }
    }

    handleActionTab(e) {
        let ui = e.data.ui;
        let target = e.currentTarget;
        let id = $(target).attr('id');
        let tabbedPane = e.data.component;
        ui.dispatchWorkspaceIntent(
            tabbedPane,
            WORKSPACE_INTENTS.SELECT_CONTEXT,
            {contextId: id}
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
        this.installModels(component);
        this.createHtml(component);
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
        component.setDataManager(manager);

        if (component.getEditorManager() == null) {
            let editorManager = new EditorManager(component);
            component.setEditorManager(editorManager);

            let editors = this.createDefaultEditors(component);
            this.defaultEditors.set(component, editors);

            for (let i = 0; i < editors.length; i++) {
                let editor = editors[i];
                component.registerEditorView({
                    viewId: editor.getType(),
                    type: editor.getType(),
                    providerName: 'builtin-demo',
                    editor: editor
                });
            }
            return;
        }

        this.defaultEditors.set(component, []);
    }

    createManager(component) {
        return new MemoryDataManager();
    }

    createDefaultEditors(component) {
        return [
            new WorkspaceDocumentEditor({viewId: 'visual', mode: 'visual', tabbedPane: component}),
            new WorkspaceDocumentEditor({viewId: 'source', mode: 'source', tabbedPane: component})
        ];
    }

    uninstallManagers(component) {
        let editors = this.defaultEditors.get(component) || [];
        for (let i = 0; i < editors.length; i++) {
            let editor = editors[i];
            component.unregisterEditorView(editor.getType());
            editor.dispose();
        }
        this.defaultEditors.delete(component);
        if (editors.length > 0) {
            component.setEditorManager(null);
        }
        component.setDataManager(null);
    }

    createModel(component) {
        return new SelectedInstrumentsModel();
    }

    installModels(component) {
        let selModel = component.getSelectedModel();
        if (typeof selModel === "undefined") {
            selModel = this.createModel(component);
            selModel.addStateChangedListener(this);
            component.setSelectedModel(selModel);
        } else {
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
        component.removeComponentChangeListener(this.panelPluginHandler);
        component.removeDocumentChangedListener(this.panelPluginHandler);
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
            if (typeof oldModel !== "undefined") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            newModel.addStateChangedListener(this);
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
        let activeContextId = tabbedPane && typeof tabbedPane.getSelectedTabContextId === 'function'
            ? tabbedPane.getSelectedTabContextId()
            : null;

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

    stateChanged(event) {
        this.tabbedPane.transform(this.comp);
        let activeContextId = this.tabbedPane.getSelectedTabContextId();
        let comps = this.tabbedPane.getTabs();
        for (let i = 0; i < comps.length; i++) {
            comps[i].setSelected(comps[i].getID() === activeContextId);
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
