import PopUpMenu from "../components/PopUpMenu";
import MenuItem from "../components/MenuItem";
import MenuBarItem from "../components/MenuBarItem";
import ComponentEvent from "../components/event/ComponentEvent";

export default class UpdateStrategy {

    constructor() {

    }

    external(component, assistant) {
        let method = this['exec' + component.constructor.name];
        method(component, assistant);
    }

    execMenuItem(component, assistant) {
        if (assistant.size() == 0) {
            let param = assistant.getExecutionParams();
            let icon = param.icon;
            let info = param.info;
            if (icon != null && icon != '') {
                component.setIcon(icon);
            }
            if (info != null && info != '') {
                component.setLabelInfo(info);
            }
            return;
        }

        let menu = component.getMenu();

        if (menu != null) {
            menu.visit(assistant);
        }
    }

    execPopUpMenu(component, assistant) {
        let label = assistant.nextMenuItem();
        let menuItem = component.getComponentOf(label);

        if (menuItem != null) {
            if (assistant.size() == 0) {
                let param = assistant.getExecutionParams();
                if (Reflect.has(param, 'icon')) {
                    menuItem.setIcon(param.icon);
                }
                if (Reflect.has(param, 'info')) {
                    menuItem.setLabelInfo(param.info);
                }
                let evt = new ComponentEvent(assistant, {popup: component}, 'MENU_ITEM_UPDATE', menuItem);
                assistant.fireUpdate(evt);
                return;
            }
            menuItem.visit(assistant);
        }
    }

    execMenuBarItem(component, assistant) {
        if (assistant.size() == 0) {
            return;
        }

        let menu = component.getMenu();

        if (menu != null) {
            menu.visit(assistant);
        }
    }
}
