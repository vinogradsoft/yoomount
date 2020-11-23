import Container from "./Container";
import PopUpMenuUI from "./ui/PopUpMenuUI";

export default class PopUpMenu extends Container {

    constructor() {
        super();
        this.visible = false;
        this.init();
    }

    init() {
        this.parentMenuHandler = new ParentMenuHandler(this);
        this.handler = new Handler(this);
        this.setUI(PopUpMenuUI.createUi(this));
    }

    setMenuManager(menuManager) {
        if (this.menuManager != null) {
            let len = this.getComponentCount();
            if (len > 0) {

                for (var i = 0; i < len; i++) {
                    let item = this.components[i];
                    this.menuManager.removeMenuItem(item);
                }

            }
        }
        if (menuManager == null) {
            super.setMenuManager(menuManager);
            return;
        }


        let  len2 = this.getComponentCount();
        for (var ii = 0; ii < len2; ii++) {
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
            if (currentValue.constructor.name != 'MenuItem') {
                return false;
            }
            return currentValue.getLabel() == label;
        });

        return this.getComponentAt(idx);
    }

}

class Handler {

    constructor(comp) {
        this.comp = comp;
        this.comp.addPropertyChengeListener(this);
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name === 'MODEL_CHANGED') {
            let oldModel = proppertyEvent.getOldValue();
            if (oldModel != null) {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = proppertyEvent.getNewValue();
            newModel.addStateChangedListener(this);
        } else if (name === 'COMPONENT_ADDED') {
            let newMenuItem = proppertyEvent.getNewValue();
            newMenuItem.addPropertyChengeListener(this, 'POPUP_MENU_CHANGED');
            let menu = newMenuItem.getMenu();
            if (menu != null) {
                this.comp.addComponentChengeListener(menu.parentMenuHandler);
            }
        } else if (name === 'COMPONENT_REMOVED') {
            let removeMenuItem = proppertyEvent.getNewValue();
            removeMenuItem.removePropertyChengeListener(this);
            let menu = removeMenuItem.getMenu();
            if (menu != null) {
                this.comp.removeComponentChengeListener(menu.parentMenuHandler);
            }
        } else if (name === 'POPUP_MENU_CHANGED') {
            let oldMenu = proppertyEvent.getOldValue();
            let newMenu = proppertyEvent.getNewValue();
            if (oldMenu != null) {
                this.comp.removeComponentChengeListener(oldMenu.parentMenuHandler);
            }
            if (newMenu != null) {
                this.comp.addComponentChengeListener(newMenu.parentMenuHandler);
            }
        }

        this.comp.transform(this.comp);
    }

    stateChanged(e) {
        this.comp.transform(this.comp);
    }

}

class ParentMenuHandler {

    constructor(comp) {
        this.comp = comp;
    }

    componentVisible(e) {

    }

    componentHiden(e) {
        this.comp.setVisible(false);
    }
}