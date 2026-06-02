import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/dock-area-container.html";
import {createRoleTemplate} from "./RoleTemplate";
import {setUiValue} from "./StateContract";
import DockAreaDropZone from "../../dnd2/DockAreaDropZone";

var ui = null;

const DOCK_AREA_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        items: '[data-ym-role="dock-area-items"]'
    },
    defaultRole: "items",
    requiredRoles: ["dock-area-root", "dock-area-items"]
});

export default class DockAreaUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new DockAreaUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return DOCK_AREA_ROLE_TEMPLATE;
    }

    createHtml(component) {
        super.createHtml(component);
        component.setDropZoneProgram("items", new DockAreaDropZone());
        this.applyPositionState(component);
    }

    firePropertyChange(propertyEvent) {
        if (propertyEvent.getPropertyName() === "DOCK_AREA_POSITION_CHANGED") {
            this.applyPositionState(propertyEvent.getSource());
        }
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    transform(component) {
        this.applyPositionState(component);
        let html = component.getHtml();
        let rootElement = html != null && typeof html.get === "function" ? html.get() : null;
        if (!(rootElement instanceof Element) || typeof component.getItems !== "function") {
            return;
        }

        let selector = this.getDefaultRoleSelector(component, "items");
        let itemsContainer = rootElement.matches(selector)
            ? rootElement
            : rootElement.querySelector(selector);
        if (!(itemsContainer instanceof Element)) {
            return;
        }

        let items = component.getItems();
        for (let i = 0; i < items.length; i++) {
            let itemHtml = items[i] != null && items[i].html != null
                ? items[i].html
                : items[i] != null && typeof items[i].getHtml === "function"
                    ? items[i].getHtml()
                    : null;
            let itemElement = itemHtml != null && typeof itemHtml.get === "function" ? itemHtml.get() : null;
            if (itemElement instanceof Element) {
                itemsContainer.appendChild(itemElement);
            }
        }
    }

    applyPositionState(component) {
        let html = component != null && typeof component.getHtml === "function"
            ? component.getHtml()
            : null;
        if (html != null) {
            setUiValue(html, "position", component.getPosition());
        }
    }

}
