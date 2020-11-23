import PopUpMenu from "../components/PopUpMenu";
import MenuItem from "../components/MenuItem";
import MenuBarItem from "../components/MenuBarItem";
import ComponentEvent from "../components/event/ComponentEvent";

export default class InsertStrategy {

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
        } else {
            let popUpMenu = new PopUpMenu();
            component.setMenu(popUpMenu);
            popUpMenu.visit(assistant);
        }
    }

    execPopUpMenu(component, assistant) {
        let label = assistant.nextMenuItem();
        let menuItem = component.getComponentOf(label);

        if (menuItem != null) {
            menuItem.visit(assistant);
        } else {
            let menuItem2 = new MenuItem();
            menuItem2.setLabel(label);
            component.add(menuItem2);
            let size = assistant.size();
            menuItem2.visit(assistant);
            if (size == 0) {
                let evt = new ComponentEvent(assistant, {popup: component}, 'MENU_ITEM_CREATED', menuItem2);
                assistant.fireCreate(evt);
            }
        }
    }

    execMenuBarItem(component, assistant) {
        if (assistant.size() == 0) {
            return;
        }

        let menu = component.getMenu();

        if (menu != null) {
            menu.visit(assistant);
        } else {
            let popUpMenu = new PopUpMenu();
            component.setMenu(popUpMenu);
            popUpMenu.visit(assistant);
        }
    }
}
