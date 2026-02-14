import ComponentUI from "./ComponentUI";
import SelectedInstrumentsModel from "../SelectedInstrumentsModel";
import container from '../html/tabbed-pane/tabbed-pane-container.html';
import DataManager from "../DataManager";
import MemoryDataManager from "../MemoryDataManager";
import PopUpMenu from "../PopUpMenu";
import MenuItem from "../MenuItem";
import IconButton from "../IconButton";
import FleetinglyMenuManager from "../FleetinglyMenuManager";
import $ from "../../utils/DOMUtils.js";
import Tab from "../Tab";


export default class TabbedPaneUI extends ComponentUI {

    constructor(component) {
        super();
        this.tabbedPane = component;
        this.panelPluginHandler = new TabbedPluginHandler();
    }

    static createUi(component) {
        return new TabbedPaneUI(component);
    }

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
    }

    htmlInserted(component) {
        $("#" + component.getID() + ' .cmln-tabs').on('click', '.cmln-tab', {component: component}, this.handleActionTab);
        $("#" + component.getID())
            .on('click', '.cmln-tabs-list-button',
                {component: component}, this.handleActionListTab);
    }

    htmlRemoved(component) {
        $("#" + component.getID() + ' .cmln-tabs').off('click', this.handleActionTab);
        $("#" + component.getID()).off('click', this.handleActionListTab);
    }

    handleActionListTab(e) {
        var tabbedPane = e.data.component;
        let tabs = tabbedPane.getTabs();
        let len = tabs.length;

        if (len < 1) {
            return true;
        }

        let handle = {
            actionPerformed: function (e) {
                let item = e.getSource();
                let command = e.getActionCommand();
                let paramCommand = command.split('#');

                if (paramCommand[0] === 'close') {

                    let menuItem = item.getParent();
                    let popup = menuItem.getParent();
                    popup.setVisible(false);
                    let manager = popup.getMenuManager();
                    manager.setComponent(null);
                    let id = paramCommand[1];
                    //  let index = tabbedPane.getIndexOf(id);
                    tabbedPane.removeTab(id);
                    // tabbedPane.setSelectedTab(index);
                    let comps = popup.getComponents();

                    for (let i = 0; i < comps.length; i++) {
                        let it = comps[i];
                        let component = it.getComponentAt(0);
                        component.removeActionListener(this);
                        it.removeActionListener(this);
                    }
                    return;
                }

                if (paramCommand[0] === 'select') {

                    let popup = item.getParent();
                    popup.setVisible(false);
                    let manager = popup.getMenuManager();
                    manager.setComponent(null);
                    let index = tabbedPane.getIndexOf(paramCommand[1]);
                    tabbedPane.setSelectedTab(index);
                    let comps = popup.getComponents();

                    for (let i = 0; i < comps.length; i++) {
                        let it = comps[i];
                        let component = it.getComponentAt(0);
                        component.removeActionListener(this);
                        it.removeActionListener(this);
                    }
                }
            }
        };

        let popup = new PopUpMenu();
        $(popup.getHtml()).attr('tabindex', '-1');

        let menuManager = new FleetinglyMenuManager();
        menuManager.setComponent(popup);
        for (let i = 0; i < len; i++) {
            let menuItem = new MenuItem();
            let tab = tabs[i];
            menuItem.setLabel(tab.getLabel());

            let close = new IconButton();

            menuItem.setIcon(tab.getIcon());
            menuItem.addTo('info', close);
            let command = tab.getID();

            close.setActionCommand('close#' + command);
            menuItem.setActionCommand('select#' + command);

            menuItem.addActionListener(handle);
            close.addActionListener(handle);

            popup.add(menuItem);
        }
        let target = e.currentTarget;

        let rectTarget = target.getBoundingClientRect();
        popup.setLocation(-99999, -99999);
        popup.setVisible(true);

        let popupElement = document.getElementById(popup.getID());
        let rect = popupElement.getBoundingClientRect();
        popup.setLocation(rectTarget.right - rect.width, rectTarget.bottom);
        let popupHtml = popup.getHtml();
        if (popupHtml) {
            $(popupHtml).focus();
        }
    }

    handleActionTab(e) {
        let target = e.currentTarget;
        let id = $(target).attr('id');
        let tabbedPane = e.data.component;
        let index = tabbedPane.getIndexOf(id);
        tabbedPane.setSelectedTab(index);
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
        component.setEditorManager(manager);//dataManager set
        // comp.EditorManager
    }

    createManager(component) {
        return new MemoryDataManager();
    }

    uninstallManagers(component) {
        component.setEditorManager(null);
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
        return '.cmln-tab-page';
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
        this.tabbedPane.removeComponentOf(event.getActionCommand());
    }

    stateChanged(event) {
        this.tabbedPane.transform(this.comp);
        let model = this.tabbedPane.selectedModel;
        if (model) {
            let idx = model.getSelectedIndex();
            let comps = this.tabbedPane.getComponents();
            for (let i = 0; i < comps.length; i++) {
                if (i !== idx) {
                    comps[i].setSelected(false);
                } else {
                    comps[i].setSelected(true);
                }
            }
        }
    }
}

class TabbedPluginHandler {

    componentVisible(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let accept = this.checkAcceptBehavior(component, true, inserted, true);
        //  let subscribe = this.checkSubscribeBehavior(comp, true, inserted, true);
        this.sendAccept(component, accept);
        // this.sendSubscribe(comp, subscribe);
    }

    componentHidden(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let accept = this.checkAcceptBehavior(component, false, inserted, true);
        let subscribe = this.checkSubscribeBehavior(component, false, inserted, true);
        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    insert(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.checkAcceptBehavior(component, visible, true, true);
        let subscribe = this.checkSubscribeBehavior(component, visible, true, true);
        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    remove(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.checkAcceptBehavior(component, visible, false, true);
        let subscribe = this.checkSubscribeBehavior(component, visible, false, true);
        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    sendAccept(component, state) {
        if (component.getStateAccept() === state) {
            return;
        }
        component.setStateAccept(state);
        let sender = component.getSender();
        let job = this.buildJobAccept(component.getName(), state);
        sender.sendMessage(job);
    }

    sendSubscribe(component, state) {
        if (component.getStateSubscribe() === state) {
            return;
        }
        component.setStateSubscribe(state);
        let sender = component.getSender();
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
        return visible;
    }

    checkSubscribeBehavior(plugin, visible, inserted, inContainer) {
        return visible;
    }
}