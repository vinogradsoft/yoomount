import MenuManager from "../MenuManager";

export default class TabOverflowMenuManager extends MenuManager {

    stateChanged(event) {
        if (this.component == null || !this.component.isDocumentInserted()) {
            return;
        }

        let model = event.getSource();
        let popupMenu = this.component.getMenu();
        if (popupMenu == null) {
            return;
        }

        if (!model.isSelected()) {
            popupMenu.setVisible(false);
            return;
        }

        let htmlElement = document.getElementById(this.component.getId());
        if (htmlElement == null) {
            return;
        }

        let rect = htmlElement.getBoundingClientRect();
        popupMenu.setLocation(rect.left, rect.bottom);
        popupMenu.setVisible(true);

        let popupElement = document.getElementById(popupMenu.getId());
        if (popupElement == null) {
            return;
        }

        let popupRect = popupElement.getBoundingClientRect();
        let viewportWidth = document.documentElement != null
            ? Number(document.documentElement.clientWidth) || window.innerWidth || 0
            : window.innerWidth || 0;
        let x = rect.right - popupRect.width;

        if (!Number.isFinite(x)) {
            x = rect.left;
        }

        if (viewportWidth > 0) {
            let maxX = Math.max(0, viewportWidth - popupRect.width);
            x = Math.max(0, Math.min(x, maxX));
        } else {
            x = Math.max(0, x);
        }

        popupMenu.setLocation(x, rect.bottom);
    }

}
