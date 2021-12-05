import PopUpMenu from "../components/PopUpMenu";
import MenuItem from "../components/MenuItem";
import ComponentEvent from "../components/event/ComponentEvent";

export default class InsertStrategy {

    external(component, assistant) {
        let method = this['exec' + component.constructor.name];
        method(component, assistant);
    }

    execMenuItem(component, assistant) {
        if (assistant.size() === 0) {
            let param = assistant.getExecutionParams();
            let icon = param.icon;
            let info = param.info;
            if (icon != null && icon !== '') {
                component.setIcon(icon);
            }
            if (info != null && info !== '') {
                component.setLabelInfo(info);
            }
            return;
        }

        let menu = component.getMenu();

        if (menu != null) {
          //  menu.visit(assistant);
            assistant.external(menu);
        } else {
            let popUpMenu = new PopUpMenu();
            component.setMenu(popUpMenu);
           // popUpMenu.visit(assistant);
            assistant.external(popUpMenu);
        }
    }

    execPopUpMenu(component, assistant) {
        let label = assistant.nextMenuItem();
        let menuItem = component.getComponentOf(label);

        if (menuItem != null) {
           // menuItem.visit(assistant);
            assistant.external(menuItem);
        } else {
            let menuItem2 = new MenuItem();
            menuItem2.setLabel(label);
            component.add(menuItem2);
            let size = assistant.size();
           // menuItem2.visit(assistant);
            assistant.external(menuItem2);
            if (size === 0) {
                let event = new ComponentEvent(assistant, {popup: component}, 'MENU_ITEM_CREATED', menuItem2);
                assistant.fireCreate(event);
            }
        }
    }

    execMenuBarItem(component, assistant) {
        if (assistant.size() === 0) {
            return;
        }

        let menu = component.getMenu();

        if (menu != null) {
           // menu.visit(assistant);
            assistant.external(menu);
        } else {
            let popUpMenu = new PopUpMenu();
            component.setMenu(popUpMenu);
           // popUpMenu.visit(assistant);
            assistant.external(popUpMenu);
        }
    }
}
