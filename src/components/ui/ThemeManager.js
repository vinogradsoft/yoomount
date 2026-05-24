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
        if (old === theme) {
            return false;
        }

        this.theme = theme;
        for (let listener of this.listeners) {
            if (listener != null && typeof listener.themeChanged === "function") {
                listener.themeChanged(old, theme);
            }
        }
        return true;
    }

    getTemplate(componentTypeName) {
        if (this.theme == null || this.theme.templates == null) {
            return null;
        }
        return this.theme.templates[componentTypeName] || null;
    }

    setTemplate(componentTypeName, roleTemplate) {
        if (typeof componentTypeName !== "string" || componentTypeName.length < 1) {
            return false;
        }
        if (roleTemplate == null) {
            return this.clearTemplate(componentTypeName);
        }
        if (this.getTemplate(componentTypeName) === roleTemplate) {
            return false;
        }

        let nextTheme = this.createThemeWithTemplate(componentTypeName, roleTemplate);
        return this.setTheme(nextTheme);
    }

    setTemplates(templates) {
        if (templates == null || typeof templates !== "object" || Array.isArray(templates)) {
            return false;
        }

        let entries = Object.entries(templates);
        if (entries.length < 1) {
            return false;
        }

        let oldTheme = this.theme;
        let nextTheme = Object.assign({}, oldTheme || {});
        let nextTemplates = Object.assign({}, oldTheme != null ? oldTheme.templates : null);
        let changed = false;
        for (let i = 0; i < entries.length; i++) {
            let name = entries[i][0];
            let roleTemplate = entries[i][1];
            if (typeof name !== "string" || name.length < 1) {
                continue;
            }
            if (roleTemplate == null) {
                if (Object.prototype.hasOwnProperty.call(nextTemplates, name)) {
                    delete nextTemplates[name];
                    changed = true;
                }
            } else if (nextTemplates[name] !== roleTemplate) {
                nextTemplates[name] = roleTemplate;
                changed = true;
            }
        }

        if (!changed) {
            return false;
        }

        nextTheme.templates = nextTemplates;
        return this.setTheme(nextTheme);
    }

    clearTemplate(componentTypeName) {
        if (typeof componentTypeName !== "string" || componentTypeName.length < 1) {
            return false;
        }
        if (this.getTemplate(componentTypeName) == null) {
            return false;
        }

        let nextTheme = Object.assign({}, this.theme || {});
        nextTheme.templates = Object.assign({}, this.theme != null ? this.theme.templates : null);
        delete nextTheme.templates[componentTypeName];
        return this.setTheme(nextTheme);
    }

    createThemeWithTemplate(componentTypeName, roleTemplate) {
        let nextTheme = Object.assign({}, this.theme || {});
        nextTheme.templates = Object.assign({}, this.theme != null ? this.theme.templates : null);
        if (roleTemplate == null) {
            delete nextTheme.templates[componentTypeName];
        } else {
            nextTheme.templates[componentTypeName] = roleTemplate;
        }
        return nextTheme;
    }

    addThemeChangeListener(listener) {
        if (listener == null) {
            return false;
        }
        if (this.listeners.has(listener)) {
            return false;
        }
        this.listeners.add(listener);
        return true;
    }

    removeThemeChangeListener(listener) {
        return this.listeners.delete(listener);
    }
}
