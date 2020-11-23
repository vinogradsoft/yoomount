import ComponentUI from "./ComponentUI";
import SelectedInstrumentsModel from "../SelectedInstrumentsModel";
import container from '../html/tabbed-pane/tabbed-pane-container.html';
import DataManager from "../DataManager";
import MemoryDataManager from "../MemoryDataManager";
import PopUpMenu from "../PopUpMenu";
import MenuItem from "../MenuItem";
import IconButton from "../IconButton";
import FleetinglyMenuManager from "../FleetinglyMenuManager";
import $ from "jquery";


export default class TabbedPaneUI extends ComponentUI {

    constructor(comp) {
        super();
        this.tabbedPane = comp;
        this.panelPluginHandler = new TabbedPluginHandler();
    }

    static createUi(comp) {
        return new TabbedPaneUI(comp);
    }

    createHtml(comp) {
        comp.html = $(container).attr('id', comp.getID());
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
                    let popaup = menuItem.getParent();
                    popaup.setVisible(false);
                    let manager = popaup.getMenuManager();
                    manager.setComponent(null);
                    let id = paramCommand[1];
                    //  let index = tabbedPane.getIndexOf(id);
                    tabbedPane.removeTab(id);
                    // tabbedPane.setSelectedTab(index);
                    let comps = popaup.getComponents();

                    for (var i = 0; i < comps.length; i++) {
                        let it = comps[i];
                        let c = it.getComponentAt(0);
                        c.removeActionListener(this);
                        it.removeActionListener(this);
                    }
                    return;
                }

                if (paramCommand[0] === 'select') {

                    let popaup = item.getParent();
                    popaup.setVisible(false);
                    let manager = popaup.getMenuManager();
                    manager.setComponent(null);
                    let index = tabbedPane.getIndexOf(paramCommand[1]);
                    tabbedPane.setSelectedTab(index);
                    let comps = popaup.getComponents();

                    for (var i = 0; i < comps.length; i++) {
                        let it = comps[i];
                        let c = it.getComponentAt(0);
                        c.removeActionListener(this);
                        it.removeActionListener(this);
                    }
                }
            }
        };

        let popup = new PopUpMenu();
        $(popup.getHtml()).attr('tabindex', '-1');

        let menuManager = new FleetinglyMenuManager();
        menuManager.setComponent(popup);
        for (var i = 0; i < len; i++) {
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

        let compp = document.getElementById(popup.getID());
        let rect = compp.getBoundingClientRect();
        popup.setLocation(rectTarget.right - rect.width, rectTarget.bottom);
        $(popup.getHtml()).focus();
    }

    handleActionTab(e) {
        let target = e.currentTarget;
        let id = $(target).attr('id');
        let tabbedPane = e.data.component;
        let index = tabbedPane.getIndexOf(id);
        tabbedPane.setSelectedTab(index);
    }

    transform(comp) {

    }

    installUI(comp) {
        comp.addComponentChengeListener(this);
        comp.addPropertyChengeListener(this.compHandler);
        comp.addDocumentChangedListener(this.handler);
        let id = this.createId();
        comp.setID('cmln-' + id);
        this.installListeners(comp);
        comp.setLayoutManager(this.layoutManager);
        comp.setHierarchyManager(this.hierarchyManager);
        this.installModels(comp);
        this.createHtml(comp);
        comp.addPropertyChengeListener(this);
        this.installManagers(comp);
        if (comp.visible) {
            comp.fireComponentVisible();
        } else {
            comp.fireComponentHiden();
        }
        comp.addComponentChengeListener(this.panelPluginHandler);
        comp.addDocumentChangedListener(this.panelPluginHandler);
    }

    installManagers(comp) {
        let manager = new DataManager(this);
        comp.setEditorManager(manager);//dataManager set
        comp.EditorManager
    }

    createManager(comp) {
        return new MemoryDataManager();
    }

    uninstallManagers(comp) {
        comp.setEditorManager(null);
    }

    createModel(comp) {
        return new SelectedInstrumentsModel();
    }

    installModels(comp) {
        let selModel = comp.getSelectedModel();
        if (typeof selModel === "undefined") {
            selModel = this.createModel(comp);
            selModel.addStateChangedListener(this);
            comp.setSelectedModel(selModel);
        } else {
            selModel.addStateChangedListener(this);
        }
    }

    uninstallUI(comp) {
        comp.removeComponentChengeListener(this);
        comp.removePropertyChengeListener(this.compHandler);
        comp.removeDocumentChangedListener(this.handler);
        this.uninstallListeners(comp);
        this.uninstallManagers(comp);
        comp.removeComponentChengeListener(this.panelPluginHandler);
        comp.removeDocumentChangedListener(this.panelPluginHandler);
    }

    uninstallListeners(comp) {
        comp.removePropertyChengeListener(this);
    }

    getDefaultSelectorOfTabListSpace(comp) {
        return '.cmln-tabs-list-button';
    }

    getDefaultSelectorOfTabSpace(comp) {
        return '.cmln-tabs';
    }

    getDefaultSelectorOfEditorSpace(comp) {
        return '.cmln-tab-page';
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name === 'SELECTED_MODEL_CHANGED') {
            let oldModel = proppertyEvent.getOldValue();
            if (typeof oldModel !== "undefined") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = proppertyEvent.getNewValue();
            newModel.addStateChangedListener(this);
        } else if (name === 'COMPONENT_ADDED') {
            let comp = proppertyEvent.getNewValue();
            if (comp.constructor.name === 'Tab') {
                comp.addActionListener(this);
                comp.setActionCommand(comp.getID());
            }
        } else if (name === 'COMPONENT_REMOVED') {
            let comp = proppertyEvent.getNewValue();
            if (comp.constructor.name === 'Tab') {
                comp.removeActionListener(this);
            }
        }
    }

    actionPerformed(e) {
        this.tabbedPane.removeComponentOf(e.getActionCommand());
    }

    stateChanged(e) {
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

    constructor() {
    }

    componentVisible(e) {
        let comp = e.getSource();
        let inserted = comp.isDocumentInserted();
        let accept = this.checkAcceptBehavior(comp, true, inserted, true);
        //  let subscribe = this.checkSubscribeBehavior(comp, true, inserted, true);
        this.sendAccept(comp, accept);
        // this.sendSubscribe(comp, subscribe);
    }

    componentHiden(e) {
        let comp = e.getSource();
        let inserted = comp.isDocumentInserted();
        let accept = this.checkAcceptBehavior(comp, false, inserted, true);
        let subscribe = this.checkSubscribeBehavior(comp, false, inserted, true);
        this.sendAccept(comp, accept);
        this.sendSubscribe(comp, subscribe);
    }

    insert(e) {
        let comp = e.getSource();
        let visible = comp.isVisible();
        let accept = this.checkAcceptBehavior(comp, visible, true, true);
        let subscribe = this.checkSubscribeBehavior(comp, visible, true, true);
        this.sendAccept(comp, accept);
        this.sendSubscribe(comp, subscribe);
    }

    remove(e) {
        let comp = e.getSource();
        let visible = comp.isVisible();
        let accept = this.checkAcceptBehavior(comp, visible, false, true);
        let subscribe = this.checkSubscribeBehavior(comp, visible, false, true);
        this.sendAccept(comp, accept);
        this.sendSubscribe(comp, subscribe);
    }

    sendAccept(comp, state) {
        if (comp.getStateAccept() === state) {
            return;
        }
        comp.setStateAccept(state);
        let sender = comp.getSender();
        let job = this.buildJobAccept(comp.getName(), state);
        sender.sendMessage(job);
    }

    sendSubscribe(comp, state) {
        if (comp.getStateSubscribe() === state) {
            return;
        }
        comp.setStateSubscribe(state);
        let sender = comp.getSender();
        let job = this.buildJobSubscribe(comp.getName(), state);
        sender.sendMessage(job);
    }

    buildJobAccept(name, state) {
        let job = {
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
        return job;
    }

    buildJobSubscribe(name, state) {
        let job = {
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
        return job;
    }

    checkAcceptBehavior(plugin, visible, inserted, inContainer) {
        return visible;
    }

    checkSubscribeBehavior(plugin, visible, inserted, inContainer) {
        return visible;
    }
}