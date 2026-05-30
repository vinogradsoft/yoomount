import Container from "./Container";
import EditorShellUI from "./ui/EditorShellUI";

function cloneContextValue(value, seen = new WeakMap()) {
    if (Array.isArray(value)) {
        if (seen.has(value)) {
            return seen.get(value);
        }

        let result = [];
        seen.set(value, result);
        value.forEach((item) => {
            result.push(cloneContextValue(item, seen));
        });
        return result;
    }

    if (value != null && typeof value === "object") {
        let prototype = Object.getPrototypeOf(value);
        if (prototype !== Object.prototype && prototype !== null) {
            return value;
        }
        if (seen.has(value)) {
            return seen.get(value);
        }

        let result = {};
        seen.set(value, result);
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneContextValue(value[key], seen);
        }
        return result;
    }

    return value;
}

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
        this.activeContext = null;
        this.commandRuntime = null;
        this.undoRuntime = null;
        this.taskRuntime = null;
        this.name = 'EditorShell';
        this.init();
    }

    init() {
        this.setUI(EditorShellUI.createUi(this));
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

    setActiveContext(context = null) {
        this.activeContext = context != null && typeof context === "object"
            ? cloneContextValue(context)
            : null;
        return true;
    }

    setContext(context = null) {
        return this.setActiveContext(context);
    }

    updateContext(context = null) {
        return this.setActiveContext(context);
    }

    onContextChanged(context = null) {
        return this.setActiveContext(context);
    }

    notifyLayoutChanged() {
        let children = typeof this.getChildComponents === "function"
            ? this.getChildComponents()
            : [];
        let handled = false;

        for (let i = 0; i < children.length; i++) {
            let child = children[i];
            if (child != null && typeof child.notifyLayoutChanged === "function") {
                handled = child.notifyLayoutChanged() === true || handled;
            } else if (child != null && typeof child.onLayoutChanged === "function") {
                handled = child.onLayoutChanged() === true || handled;
            }
        }

        return handled;
    }

    getActiveContext() {
        return this.activeContext != null ? cloneContextValue(this.activeContext) : null;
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
