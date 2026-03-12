function isComponent(value) {
    return value != null
        && typeof value === "object"
        && typeof value.getParent === "function"
        && typeof value.getId === "function";
}

function normalizeControls(input) {
    let source = Array.isArray(input)
        ? input
        : input == null
            ? []
            : [input];
    let normalized = [];

    for (let i = 0; i < source.length; i++) {
        let component = source[i];
        if (!isComponent(component) || normalized.indexOf(component) !== -1) {
            continue;
        }
        normalized.push(component);
    }

    return normalized;
}

export default class TabHeaderControlsHost {

    constructor(owner) {
        this.owner = owner;
        this.controlsByTabId = new Map();
    }

    get(tabId) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return [];
        }

        let controls = this.controlsByTabId.get(tabId);
        return Array.isArray(controls) ? controls.slice() : [];
    }

    getAll() {
        let all = [];
        let groups = Array.from(this.controlsByTabId.values());

        for (let i = 0; i < groups.length; i++) {
            let controls = groups[i];
            for (let j = 0; j < controls.length; j++) {
                let component = controls[j];
                if (all.indexOf(component) === -1) {
                    all.push(component);
                }
            }
        }

        return all;
    }

    getActive() {
        let owner = this.owner;
        let activeTabId = owner != null && typeof owner.getSelectedTabId === "function"
            ? owner.getSelectedTabId()
            : null;
        return this.get(activeTabId);
    }

    set(tabId, controls = []) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return false;
        }

        let owner = this.owner;
        let hasTab = owner != null && typeof owner.hasTab === "function"
            ? owner.hasTab(tabId)
            : false;
        if (!hasTab && !this.controlsByTabId.has(tabId)) {
            return false;
        }

        let normalized = normalizeControls(controls);
        let previous = this.get(tabId);

        for (let i = 0; i < normalized.length; i++) {
            this.detachFromOtherTabs(normalized[i], tabId);
        }

        for (let i = 0; i < previous.length; i++) {
            let component = previous[i];
            if (normalized.indexOf(component) === -1 && owner != null && component.getParent() === owner) {
                owner.removeComponent(component);
            }
        }

        if (normalized.length > 0) {
            this.controlsByTabId.set(tabId, normalized);
        } else {
            this.controlsByTabId.delete(tabId);
        }

        for (let i = 0; i < normalized.length; i++) {
            let component = normalized[i];
            if (owner != null && component.getParent() !== owner) {
                owner.addTo("tabHeaderControls", component);
            }
        }

        return true;
    }

    clear(tabId) {
        return this.set(tabId, []);
    }

    clearAll() {
        let tabIds = Array.from(this.controlsByTabId.keys());
        for (let i = 0; i < tabIds.length; i++) {
            this.clear(tabIds[i]);
        }
        return true;
    }

    detachFromOtherTabs(component, exceptTabId = null) {
        let entries = Array.from(this.controlsByTabId.entries());
        for (let i = 0; i < entries.length; i++) {
            let tabId = entries[i][0];
            let controls = entries[i][1];
            if (tabId === exceptTabId || controls.indexOf(component) === -1) {
                continue;
            }

            let next = controls.filter((entry) => entry !== component);
            if (next.length > 0) {
                this.controlsByTabId.set(tabId, next);
            } else {
                this.controlsByTabId.delete(tabId);
            }
        }
    }

}
