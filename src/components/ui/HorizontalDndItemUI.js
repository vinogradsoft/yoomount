import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/horizontal-dnd-item-container.html";
import {createRoleTemplate} from "./RoleTemplate";
import HorizontalDndItemDraggableProgram from "../../dnd2/HorizontalDndItemDraggableProgram";

var ui = null;

const HORIZONTAL_DND_ITEM_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        label: '[data-ym-role="horizontal-dnd-item-label"]'
    },
    defaultRole: 'label',
    requiredRoles: ['horizontal-dnd-item-root', 'horizontal-dnd-item-label']
});

export default class HorizontalDndItemUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new HorizontalDndItemUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return HORIZONTAL_DND_ITEM_ROLE_TEMPLATE;
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    createHtml(component) {
        super.createHtml(component);
        component.setDraggableProgram(new HorizontalDndItemDraggableProgram());
        this.transform(component);
    }

    transform(component) {
        let html = component.getHtml();
        let rootElement = html != null && typeof html.get === "function" ? html.get() : null;
        if (!(rootElement instanceof Element)) {
            return;
        }

        let labelElement = rootElement.querySelector('[data-ym-role="horizontal-dnd-item-label"]');
        if (labelElement instanceof Element) {
            labelElement.textContent = typeof component.getLabel === "function" ? component.getLabel() : "";
        }
    }

    firePropertyChange(propertyEvent) {
        if (propertyEvent.getPropertyName() === "LABEL_CHANGED") {
            this.transform(propertyEvent.getSource());
        }
    }

}
