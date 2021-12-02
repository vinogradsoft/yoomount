import MenuItem from "./MenuItem";
import PopUpMenu from "./PopUpMenu";
import $ from "jquery";

export default class MenuManager {

    constructor() {
        this.menuItems = [];
        this.popupMenus = [];
        this.component = null;
    }

    setComponent(component) {
        if (this.component != null) {
            this.component.setMenuManager(null);
            this.component.removePropertyChengeListener(this);
            this.component.removeDocumentChangedListener(this);
            let model = this.component.getModel();
            model.removeStateChangedListener(this);
            this.deleteComponent(this.component);
        }
        if (component == null) {
            return;
        }
        this.component = component;
        if (component.isDocumentInserted()) {
            this.insertComponent(component);
        }
        this.component.setMenuManager(this);

        this.component.addPropertyChengeListener(this, 'POPUP_MENU_CHANGED');
        this.component.addPropertyChengeListener(this, 'MODEL_CHANGED');
        let menu = this.component.getMenu();
        if (menu != null) {
            let model = this.component.getModel();
            model.addStateChangedListener(this);
        }

        this.component.addDocumentChangedListener(this);
    }

    getComponent() {
        return this.component;
    }

    addMenuItem(menuItem) {
        menuItem.setMenuManager(this);
        menuItem.addPropertyChengeListener(this, 'POPUP_MENU_CHANGED');
        menuItem.addDocumentChangedListener(this);
        if (menuItem.isDocumentInserted()) {
            this.insertMenuItem(menuItem);
        }
        this.menuItems.push(menuItem);
    }

    removeMenuItem(menuItem) {
        let idx = this.menuItems.indexOf(menuItem);
        if (idx === -1) {
            return;
        }

        let item = this.menuItems[idx];
        item.setMenuManager(null);
        item.removePropertyChengeListener(this);
        item.removeDocumentChangedListener(this);
        this.deleteMenuItem(item);
        this.menuItems.splice(idx, 1);
    }

    addPopupMenu(popupMenu) {
        console.log('addPopupMenu', popupMenu);
        popupMenu.setMenuManager(this);
        popupMenu.addPropertyChengeListener(this, 'COMPONENT_ADDED');
        popupMenu.addPropertyChengeListener(this, 'COMPONENT_REMOVED');
        popupMenu.addDocumentChangedListener(this);
        if (popupMenu.isDocumentInserted()) {
            this.insertPopupMenu(popupMenu);

        }
        this.popupMenus.push(popupMenu);
    }

    removePopupMenu(popupMenu) {
        let idx = this.popupMenus.indexOf(popupMenu);
        if (idx === -1) {
            return;
        }

        let popup = this.popupMenus[idx];
        popup.setMenuManager(null);
        popup.removePropertyChengeListener(this);
        popup.removeDocumentChangedListener(this);
        this.deletePopupMenu(popup);
        this.popupMenus.splice(idx, 1);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'COMPONENT_ADDED') {
            let menuItem = propertyEvent.getNewValue();
            this.addMenuItem(menuItem);
            // menuItem.setMenuManager(this);
            console.log('this.insertPopupMenu', menuItem);
        } else if (name === 'COMPONENT_REMOVED') {
            let menuItem = propertyEvent.getNewValue();
            //  menuItem.setMenuManager(null);
            this.removeMenuItem(menuItem)
        } else if (name === 'POPUP_MENU_CHANGED') {
            let oldMenu = propertyEvent.getOldValue();
            if (oldMenu != null) {
                oldMenu.setMenuManager(null);
            }
            let newMenu = propertyEvent.getNewValue();
            if (newMenu != null) {
                newMenu.setMenuManager(this);
            }
        } else if (name === 'MODEL_CHANGED') {
            let oldModel = propertyEvent.getOldValue();
            if (typeof oldModel !== "undefined") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            newModel.addStateChangedListener(this);
        }
    }

    insert(e) {
        let component = e.getChild();

        if (this.component === component) {
            this.insertComponent(component, e);
            return;
        }

        if (component instanceof MenuItem) {
            this.insertMenuItem(component, e);
        } else if (component instanceof PopUpMenu) {
            console.log('componentcomponent', component);
            this.insertPopupMenu(component, e);
        }
    }

    remove(e) {
        let component = e.getChild();
        if (this.component === component) {
            this.deleteComponent(component, e);
            return;
        }

        if (component instanceof MenuItem) {
            this.deleteMenuItem(component, e);
        } else if (component instanceof PopUpMenu) {
            this.deletePopupMenu(component, e);
        }
    }

    stateChanged(e) {
        if (!this.component.isDocumentInserted()) {
            return;
        }

        let model = e.getSource();
        let popupMenu = this.component.getMenu();
        let htmlElement = document.getElementById(this.component.getID());
        let rect = htmlElement.getBoundingClientRect();

        popupMenu.setLocation(rect.left, rect.bottom);
        popupMenu.setVisible(model.isSelected());
    }

    insertComponent(comp, e) {
        $("#" + comp.getID()).on('blur', {component: comp}, this.componentHandler);
    }

    componentHandler(e) {
        let comp = e.data.component;
        let orig = e.originalEvent;
        //TODO: !!! баг совместный MBIMenuManager
        if (comp.isSelected() && !$(orig.relatedTarget).hasClass('cmln-popup-menu-item')) {
            comp.setSelected(false);
           // $(this).focus();
        }
        $(this).focus();
    }

    insertPopupMenu(comp, e) {
        var self = this;
        $("#" + comp.getID()).on('click', '.cmln-popup-menu-item',
            {component: this.component, popupMenu: comp},
            function (e) {
                return self.popupHandler;
            });
    }

    popupHandler(e) {
        let target = $(e.currentTarget);
        let id = target.attr('id');
        let popupMenu = e.data.popupMenu;
        let comp = popupMenu.getComponent(id);
        if (!comp.isEnable()) {
            return true;
        }

        if (comp.getMenu() != null) {
            return true;
        }

        e.data.component.setSelected(false);
    }

    insertMenuItem(comp, e) {

    }

    deleteComponent(comp, e) {
        $("#" + comp.getID()).off('blur', this.componentHandler);
    }

    deletePopupMenu(comp, e) {
        $("#" + comp.getID()).off('click', this.popupHandler);
    }

    deleteMenuItem(comp, e) {

    }
}