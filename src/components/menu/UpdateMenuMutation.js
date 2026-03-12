import MenuItem from "../MenuItem";
import PopUpMenu from "../PopUpMenu";
import MenuBarItem from "../MenuBarItem";
import ComponentEvent from "../event/ComponentEvent";

export default class UpdateMenuMutation {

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

        throw new Error("UpdateMenuMutation does not support component " + this.getComponentTypeName(component));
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
        if (menu != null) {
            menu.visit(assistant);
        }
    }

    applyPopUpMenu(component, assistant) {
        let label = assistant.nextMenuItem();
        let menuItem = component.getComponentOf(label);
        if (menuItem == null) {
            return;
        }

        if (assistant.size() === 0) {
            let params = assistant.getExecutionParams();
            if (Object.prototype.hasOwnProperty.call(params, "icon")) {
                menuItem.setIcon(params.icon);
            }
            if (Object.prototype.hasOwnProperty.call(params, "info")) {
                menuItem.setLabelInfo(params.info);
            }
            let event = new ComponentEvent(assistant, {popup: component}, "MENU_ITEM_UPDATE", menuItem);
            assistant.fireUpdate(event);
            return;
        }

        menuItem.visit(assistant);
    }

    applyMenuBarItem(component, assistant) {
        if (assistant.size() === 0) {
            return;
        }

        let menu = component.getMenu();
        if (menu != null) {
            menu.visit(assistant);
        }
    }
}
