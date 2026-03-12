import MenuItem from "../MenuItem";
import PopUpMenu from "../PopUpMenu";
import MenuBarItem from "../MenuBarItem";
import ComponentEvent from "../event/ComponentEvent";

export default class RemoveMenuMutation {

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

        throw new Error("RemoveMenuMutation does not support component " + this.getComponentTypeName(component));
    }

    getComponentTypeName(component) {
        if (component != null && component.constructor != null && typeof component.constructor.name === "string") {
            return component.constructor.name;
        }
        return typeof component;
    }

    applyMenuItem(component, assistant) {
        let menu = component.getMenu();
        if (menu == null) {
            return;
        }

        menu.visit(assistant);
        let components = menu.getComponents();
        let hasNestedMenuItems = false;
        for (let i = 0; i < components.length; i++) {
            if (components[i] instanceof MenuItem) {
                hasNestedMenuItems = true;
                break;
            }
        }

        if (!hasNestedMenuItems) {
            component.setMenu(null);
        }
    }

    applyPopUpMenu(component, assistant) {
        let label = assistant.nextMenuItem();
        let menuItem = component.getComponentOf(label);
        if (menuItem == null) {
            return;
        }

        let menu = menuItem.getMenu();
        if (menu == null) {
            component.removeComponent(menuItem);
            let event = new ComponentEvent(assistant, {popup: component}, "MENU_ITEM_REMOVED", menuItem);
            assistant.fireRemove(event);
            return;
        }

        menuItem.visit(assistant);
        if (menuItem.getMenu() == null) {
            component.removeComponent(menuItem);
        }
    }

    applyMenuBarItem(component, assistant) {
        if (assistant.size() === 0) {
            return;
        }

        let menu = component.getMenu();
        if (menu == null) {
            return;
        }

        menu.visit(assistant);
        let components = menu.getComponents();
        let hasNestedMenuItems = false;
        for (let i = 0; i < components.length; i++) {
            if (components[i] instanceof MenuItem) {
                hasNestedMenuItems = true;
                break;
            }
        }

        if (!hasNestedMenuItems) {
            component.setMenu(null);
        }
    }
}
