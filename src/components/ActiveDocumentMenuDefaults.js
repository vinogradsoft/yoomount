export const ACTIVE_DOCUMENT_MENU_IDS = Object.freeze({
    UNDO: "active-document.menu.undo",
    REDO: "active-document.menu.redo"
});

export function createActiveDocumentMenuContributions() {
    return [
        {
            id: ACTIVE_DOCUMENT_MENU_IDS.UNDO,
            category: "menu",
            label: "Undo",
            order: 10,
            meta: {
                path: "Edit/Undo",
                execute: {
                    channel: "undo",
                    actionName: "undo"
                }
            }
        },
        {
            id: ACTIVE_DOCUMENT_MENU_IDS.REDO,
            category: "menu",
            label: "Redo",
            order: 20,
            meta: {
                path: "Edit/Redo",
                execute: {
                    channel: "undo",
                    actionName: "redo"
                }
            }
        }
    ];
}
