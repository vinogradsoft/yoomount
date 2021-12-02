import Tool from "./Tool";
import MenuItemUI from "./ui/MenuItemUI";
import PropertyEvent from "./event/PropertyEvent";

export default class MenuItem extends Tool {

    constructor() {
        super();
        this.labelInfo = null;
    }

    init() {
        this.handler = this.createHandler();
        this.setUI(MenuItemUI.createUi(this));
    }

    setLabelInfo(labelInfo) {
        let oldValue = this.labelInfo;
        this.labelInfo = labelInfo;
        var evt = new PropertyEvent(this, 'SET_LABEL_INFO', oldValue, labelInfo);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getLabelInfo() {
        return this.labelInfo;
    }

    addTo(space, component) {
        if (component === this) {
            throw new Error('Component ' + component + " added himself!");
        }
        let parent = component.getParent();
        if (parent != null) {
            parent.removeComponentOf(component.getID());
        }

        if (space === 'label') {
            component.setIndicateInsert(this.getSelectorOfLabelSpace());
        } else if (space === 'info') {
            component.setIndicateInsert(this.getSelectorOfInfoSpace());
        } else if (space === 'icon') {
            component.setIndicateInsert(this.getSelectorOfIconSpace());
        }

        this.components.push(component);
        let evt = new PropertyEvent(this, this.contextSupport.COMPONENT_ADDED, null, component);
        this.contextSupport.getSupport(this).executEvent(evt);
        component.setParent(this);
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
