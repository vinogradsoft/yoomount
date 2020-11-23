
export default class EditorManager {

    constructor(tabbedPane) {
        this.editors = new Map();
        this.setTabbedPane(tabbedPane);
    }

    switchEditor(type) {
        if (!this.editors.has(type)) {
            throw new Error("This type (" + type + ") of editor is not supported!");
        }
        this.editors.forEach((editor, key, map) => {
            if (type !== key) {
                editor.setVisible(false);
            } else {
                editor.setVisible(true);
            }
        });
    }

    setTabbedPane(tabbedPane) {
        if (this.tabbedPane != null) {
            this.editors.forEach((editor, type, map) => {
                this.tabbedPane.removeEditor(type);
            });
        }
        if (tabbedPane != null && this.editors.size > 0) {
            this.editors.forEach((editor, type, map) => {
                tabbedPane.addTo('editor', editor);
            });
        }
        this.tabbedPane = tabbedPane;
    }

    registerEditor(editor) {
        let type = editor.getType();
        if (this.editors.has(type)) {
            throw new Error("An editor of this type (" + type + ") already exists!");
        }
        if (this.tabbedPane != null) {
            this.tabbedPane.addTo('editor', editor);
        }
        this.editors.set(type, editor);
    }

    unregisterEditor(type) {
        if (this.tabbedPane != null) {
            this.tabbedPane.removeEditor(type);
        }
        this.editors.delete(type);
    }
}

