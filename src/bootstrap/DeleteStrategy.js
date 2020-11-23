import PopUpMenu from "../components/PopUpMenu";
import MenuItem from "../components/MenuItem";
import MenuBarItem from "../components/MenuBarItem";
import ComponentEvent from "../components/event/ComponentEvent";

export default class DeleteStrategy {

    constructor() {

    }

    external(component, assistant) {
        let method = this['exec' + component.constructor.name];
        method(component, assistant);
    }

    execMenuItem(component, assistant) {
        let menu = component.getMenu();
        if (menu == null) {
            return;
        }
        menu.visit(assistant);
        let components = menu.getComponents();
        let max = components.length;
        let flag = false;
        for (let i = 0; i < max; i++) {
            let comp = components[i];
            if (comp.constructor.name === 'MenuItem') {
                flag = true;
                break;
            }
        }
        if (flag === false) {
            component.setMenu(null);
            return;
        }
    }

    execPopUpMenu(component, assistant) {
        let label = assistant.nextMenuItem();
        let menuItem = component.getComponentOf(label);

        if (menuItem == null) {
            return;
        }

        let menu = menuItem.getMenu();
        if (menu == null) {
            component.removeComponent(menuItem);
            let evt = new ComponentEvent(assistant, {popup: component}, 'MENU_ITEM_REMOVED', menuItem);
            assistant.fireRemove(evt);
            return;
        }
        menuItem.visit(assistant);
        let cMenu = menuItem.getMenu();
        if (cMenu == null) {
            component.removeComponent(menuItem);
        }
    }

    execMenuBarItem(component, assistant) {
        if (assistant.size() == 0) {
            return;
        }
        let menu = component.getMenu();

        if (menu != null) {
            menu.visit(assistant);
            let components = menu.getComponents();
            let max = components.length;
            let flag = false;

            for (let i = 0; i < max; i++) {
                let component = components[i];

                if (component.constructor.name == 'MenuItem') {
                    flag = true;
                    break;
                }
            }

            if (!flag) {
                component.setMenu(null);
            }
        }
    }
}
