import AbstractPanelUI from "./AbstractPanelUI";
import container from '../html/menu-bar-container.html';
import SingleSelectedModel from "../SingleSelectedModel";
import MBIMenuManager from "../MBIMenuManager";
import MenuBarAssistant from "../../bootstrap/MenuBarAssistant";
import {assertRequiredRoles} from "./RoleContract";
import $ from "../../utils/DOMUtils.js";

var ui = null;
export default class MenuBarUI extends AbstractPanelUI {

    constructor() {
        super();
        this.panelPluginHandler = new MPluginHandler();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new MenuBarUI();
            return ui;
        }
        return ui;
    }

    installUI(component) {
        component.setMenuBarAssistant(new MenuBarAssistant());
        super.installUI(component);
    }

    createModel(component) {
        return new SingleSelectedModel()
    }

    createHtml(component) {
        component.html = $(container).attr('id', component.getId());
        assertRequiredRoles("MenuBar", component.html, [
            "menu-bar-root"
        ]);
    }

    transform(component) {
        let model = component.selectedModel;
        if (model) {
            let idx = model.getSelectedIndex();
            let isSelected = model.isSelected();
            let children = component.getComponents();
            if (isSelected) {
                for (let i = 0; i < children.length; i++) {
                    if (i !== idx) {
                        children[i].setSelected(false);
                    } else {
                        let components = children[i];
                        components.setSelected(true);
                    }
                }
            } else {
                for (let i = 0; i < children.length; i++) {
                    if (i !== idx) {
                        children[i].setSelected(false);
                    } else {
                        let components = children[i];
                        components.isSelected(i) ? components.setSelected(false) : components.setSelected(true);
                    }
                }
            }
        }
    }

    htmlInserted(component) {
        let selectedModel = component.getSelectedModel();
        this.switchEventHandler(selectedModel.isSelected(), component);
        $('#' + component.getId()).on('click', '[data-ym-role="menu-bar-item-root"]', {menubar: component}, this.clickHandler);
    }

    htmlRemoved(component) {
        let selector = '#' + component.getId();
        $(selector).off('click', '[data-ym-role="menu-bar-item-root"]', this.clickHandler);
        $(selector).off('mouseover', '[data-ym-role="menu-bar-item-root"]', this.executeHandle);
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
        }
    }

    switchEventHandler(boolHover, menubar) {
        if (!menubar.isDocumentInserted()) {
            return;
        }

        if (boolHover) {
            $('#' + menubar.getId()).on('mouseover', '[data-ym-role="menu-bar-item-root"]', {menubar: menubar}, this.executeHandle);
        } else {
            $('#' + menubar.getId()).off('mouseover', '[data-ym-role="menu-bar-item-root"]', this.executeHandle);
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

    componentVisible(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let accept = this.checkAcceptBehavior(component, true, inserted, true);
        if (!inserted) {
            return;
        }
        this.sendAccept(component, accept);
    }

    componentHidden(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let accept = this.checkAcceptBehavior(component, false, inserted, true);
        if (!inserted) {
            return;
        }
        this.sendAccept(component, accept);
    }

    insert(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.checkAcceptBehavior(component, visible, true, true);
        this.sendAccept(component, accept);
    }

    remove(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.checkAcceptBehavior(component, visible, false, true);
        this.sendAccept(component, accept);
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
