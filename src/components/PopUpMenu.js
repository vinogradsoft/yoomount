import Container from "./Container";
import PopUpMenuUI from "./ui/PopUpMenuUI";
import MenuItem from "./MenuItem";

export default class PopUpMenu extends Container {

    constructor() {
        super();
        this.visible = false;
        this.init();
    }

    init() {
        this.name = 'PopUpMenu';
        this.parentMenuHandler = new ParentMenuHandler(this);
        this.handler = new Handler(this);
        this.setUI(PopUpMenuUI.createUi(this));
    }

    setMenuManager(menuManager) {
        if (this.menuManager != null) {
            let components = this.getMenuItems();
            let len = components.length;
            if (len > 0) {

                for (let i = 0; i < len; i++) {
                    let item = components[i];
                    this.menuManager.removeMenuItem(item);
                }

            }
        }

        if (menuManager == null) {
            super.setMenuManager(menuManager);
            return;
        }

        let components = this.getMenuItems();
        let len2 = components.length;

        for (let ii = 0; ii < len2; ii++) {
            let item = components[ii];

            menuManager.addMenuItem(item);
        }

        super.setMenuManager(menuManager);
    }

    visit(assistant) {
        assistant.external(this);
    }

    getMenuItems() {
        return this.getChildComponents().filter((component) => component instanceof MenuItem);
    }

    hasMenuItems() {
        return this.getMenuItems().length > 0;
    }

    getMenuItemById(itemId) {
        if (typeof itemId !== "string" || itemId.length < 1) {
            return null;
        }

        let items = this.getMenuItems();
        for (let i = 0; i < items.length; i++) {
            if (items[i].getId() === itemId) {
                return items[i];
            }
        }
        return null;
    }

    getMenuItemByLabel(label) {
        let items = this.getMenuItems();
        if (items.length === 0) {
            return null;
        }

        let idx = items.findIndex(function (currentValue) {
            return currentValue.getLabel() === label;
        });

        if (idx === -1) {
            return null;
        }

        return items[idx];
    }

}

PopUpMenu.componentName = 'PopUpMenu';

class Handler {

    constructor(component) {
        this.component = component;
        this.component.addPropertyChangeListener(this);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'MODEL_CHANGED') {
            let oldModel = propertyEvent.getOldValue();
            if (oldModel != null) {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            newModel.addStateChangedListener(this);
        } else if (name === 'COMPONENT_ADDED') {
            let newMenuItem = propertyEvent.getNewValue();
            if (!(newMenuItem instanceof MenuItem)) {
                this.component.transform(this.component);
                return;
            }
            newMenuItem.addPropertyChangeListener(this, 'POPUP_MENU_CHANGED');
            let menu = newMenuItem.getMenu();
            if (menu != null) {
                this.component.addComponentChangeListener(menu.parentMenuHandler);
            }
        } else if (name === 'COMPONENT_REMOVED') {
            let removeMenuItem = propertyEvent.getNewValue();
            if (!(removeMenuItem instanceof MenuItem)) {
                this.component.transform(this.component);
                return;
            }
            removeMenuItem.removePropertyChangeListener(this);
            let menu = removeMenuItem.getMenu();
            if (menu != null) {
                this.component.removeComponentChangeListener(menu.parentMenuHandler);
            }
        } else if (name === 'POPUP_MENU_CHANGED') {
            let oldMenu = propertyEvent.getOldValue();
            let newMenu = propertyEvent.getNewValue();
            if (oldMenu != null) {
                this.component.removeComponentChangeListener(oldMenu.parentMenuHandler);
            }
            if (newMenu != null) {
                this.component.addComponentChangeListener(newMenu.parentMenuHandler);
            }
        }

        this.component.transform(this.component);
    }

    stateChanged(e) {
        this.component.transform(this.component);
    }

}

class ParentMenuHandler {

    constructor(component) {
        this.component = component;
    }

    componentVisible(event) {

    }

    componentHidden(event) {
        this.component.setVisible(false);
    }
}
