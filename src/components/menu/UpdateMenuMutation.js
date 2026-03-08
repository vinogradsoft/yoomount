import ComponentEvent from "../event/ComponentEvent";

export default class UpdateMenuMutation {

    apply(component, assistant) {
        let method = this["apply" + component.constructor.name];
        method.call(this, component, assistant);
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
