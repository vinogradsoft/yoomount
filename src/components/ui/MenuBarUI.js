import AbstractPanelUI from "./AbstractPanelUI";
import container from '../html/menu-bar/menu-bar-container.html';
import Model from "../ToolModel";
import SingleSelectedModel from "../SingleSelectedModel";
import ActionEvent from "../event/ActionEvent";
import MBIMenuManager from "../MBIMenuManager";
import MenuBarAssistant from "../../bootstrap/MenuBarAssistant";
import $ from "jquery";

var ui = null;
export default class MenuBarUI extends AbstractPanelUI {

    constructor() {
        super();
        this.panelPluginHandler = new MPluginHandler();
    }

    static createUi(comp) {
        if (ui == null) {
            ui = new MenuBarUI();
            return ui;
        }
        return ui;
    }

    installUI(comp) {
        comp.setMenuBarAssistant(new MenuBarAssistant());
        super.installUI(comp);
    }

    createModel(comp) {
        return new SingleSelectedModel()
    }

    createHtml(comp) {
        comp.html = $(container).attr('id', comp.getID());
    }

    transform(comp) {
        let model = comp.selectedModel;
        if (model) {
            let idx = model.getSelectedIndex();
            let isSelected = model.isSelected();
            let comps = comp.getComponents();
            if (isSelected) {
                for (let i = 0; i < comps.length; i++) {
                    if (i !== idx) {
                        comps[i].setSelected(false);
                    } else {
                        let c = comps[i];
                        c.setSelected(true);
                    }
                }
            } else {
                for (let i = 0; i < comps.length; i++) {
                    if (i !== idx) {
                        comps[i].setSelected(false);
                    } else {
                        let c = comps[i];
                        c.isSelected(i) ? c.setSelected(false) : c.setSelected(true);
                    }
                }
            }
        }
    }

    htmlInserted(component) {
        let selectedModel = component.getSelectedModel();
        this.switchEventHandler(selectedModel.isSelected(), component);
        $('#' + component.getID()).on('click', '.cmln-menu-bar-item', {menubar: component}, this.clickHandler);
    }

    htmlRemoved(component) {
        $('#' + component.getID()).off('click', '.cmln-menu-bar-item', this.clickHandler);
        $('#' + component.getID()).off('mouseenter', '.cmln-menu-bar-item', this.executeHandle);
    }

    clickHandler(e) {
        let terget = $(e.currentTarget);
        let id = terget.attr('id');
        let menubar = e.data.menubar;
        let selectedModel = menubar.getSelectedModel();
        let idx = menubar.getIndexOf(id);
        if (menubar.isSelected(idx)) {
            selectedModel.clearSelection();
        } else {
            menubar.setSelected(idx);
        }
    }

    executeHandle(e) {
        let terget = $(e.currentTarget);
        let id = terget.attr('id');

        let menubar = e.data.menubar;
        let model = menubar.getSelectedModel();
        if (model.isSelected()) {
            menubar.setSelected(menubar.getIndexOf(id));
            $('#' + id).focus();
        }
    }

    switchEventHandler(boolHover, menubar) {
        if (!menubar.isDocumentInserted()) {
            return;
        }

        if (boolHover) {
            $('#' + menubar.getID()).on('mouseenter', '.cmln-menu-bar-item', {menubar: menubar}, this.executeHandle);
        } else {
            $('#' + menubar.getID()).off('mouseenter', '.cmln-menu-bar-item', this.executeHandle);
        }
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name === 'COMPONENT_ADDED') {
            let menuBarItem = proppertyEvent.getNewValue();
            let menubar = proppertyEvent.getSource();

            let menuManager = new MBIMenuManager();
            menuManager.setMenuBar(menubar);
            menuManager.setComponent(menuBarItem);
        } else if (name === 'COMPONENT_REMOVED') {
            let child = proppertyEvent.getNewValue();
            let menuManager = child.getMenuManager();
            if (menuManager == null) {
                return;
            }
            menuManager.setMenuBar(null);
            menuManager.setComponent(null);
        }
    }
}

class MPluginHandler {

    constructor() {
    }

    componentVisible(e) {
        let comp = e.getSource();
        let inserted = comp.isDocumentInserted();
        let accept = this.checkAcceptBehavior(comp, true, inserted, true);
        this.sendAccept(comp, accept);
    }

    componentHiden(e) {
        let comp = e.getSource();
        let inserted = comp.isDocumentInserted();
        let accept = this.checkAcceptBehavior(comp, false, inserted, true);
        this.sendAccept(comp, accept);
    }

    insert(e) {
        let comp = e.getSource();
        let visible = comp.isVisible();
        let accept = this.checkAcceptBehavior(comp, visible, true, true);
        this.sendAccept(comp, accept);
    }

    remove(e) {
        let comp = e.getSource();
        let visible = comp.isVisible();
        let accept = this.checkAcceptBehavior(comp, visible, false, true);
        this.sendAccept(comp, accept);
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

    checkAcceptBehavior(plugin, visible, inserted, inContainer) {
        if (!inserted) {
            return false;
        }
        return visible;
    }
}
