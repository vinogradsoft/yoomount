import AbstractPanelUI from "./AbstractPanelUI";
import container from '../html/menu-bar/menu-bar-container.html';
import SingleSelectedModel from "../SingleSelectedModel";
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
            let childs = comp.getComponents();
            if (isSelected) {
                for (let i = 0; i < childs.length; i++) {
                    if (i !== idx) {
                        childs[i].setSelected(false);
                    } else {
                        let components = childs[i];
                        components.setSelected(true);
                    }
                }
            } else {
                for (let i = 0; i < childs.length; i++) {
                    if (i !== idx) {
                        childs[i].setSelected(false);
                    } else {
                        let components = childs[i];
                        components.isSelected(i) ? components.setSelected(false) : components.setSelected(true);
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
        let selector = '#' + component.getID();
        $(selector).off('click', '.cmln-menu-bar-item', this.clickHandler);
        $(selector).off('mouseenter', '.cmln-menu-bar-item', this.executeHandle);
    }

    clickHandler(e) {
        let target = $(e.currentTarget);
        let id = target.attr('id');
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
        let target = $(e.currentTarget);
        let id = target.attr('id');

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

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'COMPONENT_ADDED') {
            let menuBarItem = propertyEvent.getNewValue();
            let menubar = propertyEvent.getSource();

            let menuManager = new MBIMenuManager();
            menuManager.setMenuBar(menubar);
            menuManager.setComponent(menuBarItem);
        } else if (name === 'COMPONENT_REMOVED') {
            let child = propertyEvent.getNewValue();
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

    checkAcceptBehavior(plugin, visible, inserted, inContainer) {
        if (!inserted) {
            return false;
        }
        return visible;
    }
}
