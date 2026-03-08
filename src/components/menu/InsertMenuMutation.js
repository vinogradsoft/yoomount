import PopUpMenu from "../PopUpMenu";
import MenuItem from "../MenuItem";
import ComponentEvent from "../event/ComponentEvent";

export default class InsertMenuMutation {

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
        if (menu == null) {
            menu = new PopUpMenu();
            component.setMenu(menu);
        }
        assistant.apply(menu);
    }

    applyPopUpMenu(component, assistant) {
        let label = assistant.nextMenuItem();
        let menuItem = component.getComponentOf(label);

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
