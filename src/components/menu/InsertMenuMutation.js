import PopUpMenu from "../PopUpMenu";
import MenuItem from "../MenuItem";
import MenuBarItem from "../MenuBarItem";
import ComponentEvent from "../event/ComponentEvent";

export default class InsertMenuMutation {

    apply(component, assistant) {
        if (component instanceof MenuItem) {
            return this.applyMenuItem(component, assistant);
        }
        if (component instanceof PopUpMenu) {
            return this.applyPopUpMenu(component, assistant);
        }
        if (component instanceof MenuBarItem) {
            return this.applyMenuBarItem(component, assistant);
        }

        throw new Error("InsertMenuMutation does not support component " + this.getComponentTypeName(component));
    }

    getComponentTypeName(component) {
        if (component != null && component.constructor != null && typeof component.constructor.name === "string") {
            return component.constructor.name;
        }
        return typeof component;
    }

    applyMenuItem(component, assistant) {
        if (assistant.size() === 0) {
            let params = assistant.getExecutionParams();
            if (params.icon != null && params.icon !== "") {
                component.setIcon(params.icon);
            }
            if (params.info != null && params.info !== "") {
                component.setLabelInfo(params.info);
            }
            return;
        }

        let menu = component.getMenu();
        if (menu == null) {
            menu = new PopUpMenu();
            component.setMenu(menu);
        }
        assistant.apply(menu);
    }

    applyPopUpMenu(component, assistant) {
        let label = assistant.nextMenuItem();
        let menuItem = component.getMenuItemByLabel(label);

        if (menuItem != null) {
            assistant.apply(menuItem);
            return;
        }

        let createdMenuItem = new MenuItem();
        createdMenuItem.setLabel(label);
        component.add(createdMenuItem);
        let remainingDepth = assistant.size();
        assistant.apply(createdMenuItem);
        if (remainingDepth === 0) {
            let event = new ComponentEvent(assistant, {popup: component}, "MENU_ITEM_CREATED", createdMenuItem);
            assistant.fireCreate(event);
        }
    }

    applyMenuBarItem(component, assistant) {
        if (assistant.size() === 0) {
            return;
        }

        let menu = component.getMenu();
        if (menu == null) {
            menu = new PopUpMenu();
            component.setMenu(menu);
        }
        assistant.apply(menu);
    }
}
