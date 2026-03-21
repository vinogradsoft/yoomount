let instance = null;

export default class ThemeManager {

    static getInstance() {
        if (instance == null) {
            instance = new ThemeManager();
        }
        return instance;
    }

    constructor() {
        this.theme = null;
        this.listeners = new Set();
    }

    getTheme() {
        return this.theme;
    }

    setTheme(theme) {
        let old = this.theme;
        this.theme = theme;
        for (let listener of this.listeners) {
            listener.themeChanged(old, theme);
        }
    }

    getTemplate(componentTypeName) {
        if (this.theme == null || this.theme.templates == null) {
            return null;
        }
        return this.theme.templates[componentTypeName] || null;
    }

    addThemeChangeListener(listener) {
        this.listeners.add(listener);
    }

    removeThemeChangeListener(listener) {
        this.listeners.delete(listener);
    }
}
