import Tool from "./Tool";
import MenuBarItemUI from "./ui/MenuBarItemUI";

export default class MenuBarItem extends Tool {

    constructor() {
        super();
    }

    init() {
        this.name = 'MenuBarItem';
        this.handler = this.createHandler();
        this.setUI(MenuBarItemUI.createUi(this));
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

    visit(assistant) {
        assistant.external(this);
    }
}
