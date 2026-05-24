import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/horizontal-dnd-strip-container.html";
import {createRoleTemplate} from "./RoleTemplate";
import HorizontalDndStripDropZone from "../../dnd2/HorizontalDndStripDropZone";

var ui = null;

const HORIZONTAL_DND_STRIP_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        items: '[data-ym-role="horizontal-dnd-strip-items"]'
    },
    defaultRole: 'items',
    requiredRoles: ['horizontal-dnd-strip-root', 'horizontal-dnd-strip-items']
});

export default class HorizontalDndStripUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new HorizontalDndStripUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return HORIZONTAL_DND_STRIP_ROLE_TEMPLATE;
    }

    createHtml(component) {
        super.createHtml(component);
        component.setDropZoneProgram("items", new HorizontalDndStripDropZone());
    }

    transform(component) {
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

}
