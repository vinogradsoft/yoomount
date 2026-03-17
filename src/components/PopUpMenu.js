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
            let len = this.getComponentCount();
            if (len > 0) {

                for (let i = 0; i < len; i++) {
                    let item = this.components[i];
                    this.menuManager.removeMenuItem(item);
                }

            }
        }

        if (menuManager == null) {
            super.setMenuManager(menuManager);
            return;
        }

        let len2 = this.getComponentCount();

        for (let ii = 0; ii < len2; ii++) {
            let item = this.components[ii];

            menuManager.addMenuItem(item);
        }

        super.setMenuManager(menuManager);
    }

    visit(assistant) {
        assistant.external(this);
    }

    getComponentOf(label) {
        if (this.components.length === 0) {
            return null;
        }

        let idx = this.components.findIndex(function (currentValue) {
            if (!(currentValue instanceof MenuItem)) {
                return false;
            }
            return currentValue.getLabel() === label;
        });

        if (idx === -1) {
            return null;
        }

        return this.getComponentAt(idx);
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
            newMenuItem.addPropertyChangeListener(this, 'POPUP_MENU_CHANGED');
            let menu = newMenuItem.getMenu();
            if (menu != null) {
                this.component.addComponentChangeListener(menu.parentMenuHandler);
            }
        } else if (name === 'COMPONENT_REMOVED') {
            let removeMenuItem = propertyEvent.getNewValue();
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
