import Container from "./Container";

function normalizeTabHeaderControls(input) {
    let source = Array.isArray(input)
        ? input
        : input == null
            ? []
            : [input];
    let normalized = [];

    for (let i = 0; i < source.length; i++) {
        let component = source[i];
        if (component == null
            || typeof component !== "object"
            || typeof component.getParent !== "function"
            || normalized.indexOf(component) !== -1) {
            continue;
        }
        normalized.push(component);
    }

    return normalized;
}

export default class EditorShell extends Container {

    constructor() {
        super();
        this.tabApi = null;
        this.tabHeaderControls = [];
        this.commandRuntime = null;
        this.undoRuntime = null;
        this.taskRuntime = null;
        this.name = 'EditorShell';
    }

    setTabApi(tabApi) {
        let normalized = tabApi != null && typeof tabApi === "object" ? tabApi : null;
        if (this.tabApi === normalized) {
            return false;
        }

        let previous = this.tabApi;
        this.tabApi = normalized;
        if (previous != null && typeof this.onTabApiDetached === "function") {
            this.onTabApiDetached(previous);
        }
        if (previous != null && previous !== normalized && typeof previous.clearHeaderControls === "function") {
            previous.clearHeaderControls();
        }
        if (normalized != null && typeof this.onTabApiAttached === "function") {
            this.onTabApiAttached(normalized);
        }
        this.syncTabHeaderControls();
        return true;
    }

    clearTabApi() {
        return this.setTabApi(null);
    }

    getTabApi() {
        return this.tabApi;
    }

    hasTabApi() {
        return this.tabApi != null;
    }

    setTabHeaderControls(controls = []) {
        this.tabHeaderControls = normalizeTabHeaderControls(controls);
        this.syncTabHeaderControls();
        return this.getTabHeaderControls();
    }

    clearTabHeaderControls() {
        this.tabHeaderControls = [];
        let tabApi = this.getTabApi();
        if (tabApi != null && typeof tabApi.clearHeaderControls === "function") {
            tabApi.clearHeaderControls();
            return true;
        }
        return this.syncTabHeaderControls();
    }

    getTabHeaderControls() {
        return this.tabHeaderControls.slice();
    }

    syncTabHeaderControls() {
        let tabApi = this.getTabApi();
        if (tabApi == null || typeof tabApi.setHeaderControls !== "function") {
            return false;
        }
        tabApi.setHeaderControls(this.getTabHeaderControls());
        return true;
    }

    onTabApiAttached(tabApi) {
    }

    onTabApiDetached(tabApi) {
    }

    setCommandRuntime(commandRuntime) {
        this.commandRuntime = commandRuntime || null;
        return this.commandRuntime;
    }

    getCommandRuntime() {
        return this.commandRuntime;
    }

    setTaskRuntime(taskRuntime) {
        this.taskRuntime = taskRuntime || null;
        return this.taskRuntime;
    }

    getTaskRuntime() {
        return this.taskRuntime;
    }

    setUndoRuntime(undoRuntime) {
        this.undoRuntime = undoRuntime || null;
        return this.undoRuntime;
    }

    getUndoRuntime() {
        return this.undoRuntime;
    }

}
