import Tool from "./Tool";
import MenuItemUI from "./ui/MenuItemUI";
import PropertyEvent from "./event/PropertyEvent";
import SlotSchema from "./SlotSchema";

export default class MenuItem extends Tool {

    constructor() {
        super();
        this.labelInfo = null;
        this.selectorOfIconSpace = null;
        this.selectorOfLabelSpace = null;
        this.selectorOfInfoSpace = null;
    }

    init() {
        this.name = 'MenuItem';
        this.handler = this.createHandler();
        this.setUI(MenuItemUI.createUi(this));
    }

    createSlotSchema() {
        return new SlotSchema({defaultSlotName: 'label'})
            .register('icon', (component) => component.getSelectorOfIconSpace())
            .register('label', (component) => component.getSelectorOfLabelSpace(), ['default'])
            .register('info', (component) => component.getSelectorOfInfoSpace());
    }

    setSlotSelector(slotName, selector) {
        let normalizedName = this.slotSchema.assertSupported(slotName, 'MenuItem');
        if (typeof selector !== 'string' || selector.length < 1) {
            throw new Error('MenuItem slot "' + normalizedName + '" selector must be a non-empty string');
        }

        if (normalizedName === 'icon') {
            this.setSelectorOfIconSpace(selector);
        } else if (normalizedName === 'label') {
            this.setSelectorOfLabelSpace(selector);
        } else if (normalizedName === 'info') {
            this.setSelectorOfInfoSpace(selector);
        }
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

    getSelectorOfIconSpace() {
        if (this.selectorOfIconSpace !== null) {
            return this.selectorOfIconSpace;
        }
        return this.ui.getDefaultSelectorOfIconSpace(this);
    }

    getSelectorOfInfoSpace() {
        if (this.selectorOfInfoSpace !== null) {
            return this.selectorOfInfoSpace;
        }
        return this.ui.getDefaultSelectorOfInfoSpace(this);
    }

    getSelectorOfLabelSpace() {
        if (this.selectorOfLabelSpace !== null) {
            return this.selectorOfLabelSpace;
        }
        return this.ui.getDefaultSelectorOfLabelSpace(this);
    }

    setSelectorOfIconSpace(selector) {
        let oldValue = this.selectorOfIconSpace;
        this.selectorOfIconSpace = selector;
        this.syncSlotOverride('icon', selector);
        let event = new PropertyEvent(this, 'SELECTOR_OF_ICON_SPACE_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setSelectorOfLabelSpace(selector) {
        let oldValue = this.selectorOfLabelSpace;
        this.selectorOfLabelSpace = selector;
        this.syncSlotOverride('label', selector);
        let event = new PropertyEvent(this, 'SELECTOR_OF_LABEL_SPACE_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setSelectorOfInfoSpace(selector) {
        let oldValue = this.selectorOfInfoSpace;
        this.selectorOfInfoSpace = selector;
        this.syncSlotOverride('info', selector);
        let event = new PropertyEvent(this, 'SELECTOR_OF_INFO_SPACE_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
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
