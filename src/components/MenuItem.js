import Tool from "./Tool";
import MenuItemUI from "./ui/MenuItemUI";
import PropertyEvent from "./event/PropertyEvent";
import SlotSchema from "./SlotSchema";

export default class MenuItem extends Tool {

    constructor() {
        super();
        this.labelInfo = null;
        this.slotSchema = this.createSlotSchema();
    }

    init() {
        this.handler = this.createHandler();
        this.setUI(MenuItemUI.createUi(this));
    }

    createSlotSchema() {
        return new SlotSchema({defaultSlotName: 'label'})
            .register('icon', (component) => component.getSelectorOfIconSpace())
            .register('label', (component) => component.getSelectorOfLabelSpace(), ['default'])
            .register('info', (component) => component.getSelectorOfInfoSpace());
    }

    getSlotSchema() {
        return this.slotSchema;
    }

    setLabelInfo(labelInfo) {
        let oldValue = this.labelInfo;
        this.labelInfo = labelInfo;
        let event = new PropertyEvent(this, 'SET_LABEL_INFO', oldValue, labelInfo);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getLabelInfo() {
        return this.labelInfo;
    }

    addTo(space, component) {
        let slot = this.slotSchema.resolve(space, this, 'MenuItem');
        this.attachComponent(component, slot.selector, slot.name);
    }

    getSelectorOfIconSpace() {
        return this.ui.getDefaultSelectorOfIconSpace(this);
    }

    getSelectorOfInfoSpace() {
        return this.ui.getDefaultSelectorOfInfoSpace(this);
    }

    getSelectorOfLabelSpace() {
        return this.ui.getDefaultSelectorOfLabelSpace(this);
    }

    setMenuManager(menuManager) {
        if (this.menuManager != null) {
            if (this.menu != null) {
                this.menuManager.removePopupMenu(this.menu);
            }
        }

        if (menuManager == null) {
            super.setMenuManager(menuManager);
            return;
        }
        if (this.menu != null) {
            menuManager.addPopupMenu(this.menu);
        }
        super.setMenuManager(menuManager);
    }

    setShowMenu(show) {
        if (this.menu == null) {
            return;
        }
        if (this.menu.isVisible() === show) {
            return;
        }

        let rect = this.getBounds();
        this.menu.setLocation(rect.getX() + rect.getWidth() - 4, rect.getY());

        this.menu.setVisible(show);
    }

    visit(assistant) {
        assistant.external(this);
    }

}
