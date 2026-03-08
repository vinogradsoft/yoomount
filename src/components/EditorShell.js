import Container from "./Container";

export default class EditorShell extends Container {

    constructor() {
        super();
        this.tabApi = null;
        this.commandRuntime = null;
        this.undoRuntime = null;
        this.taskRuntime = null;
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
        if (normalized != null && typeof this.onTabApiAttached === "function") {
            this.onTabApiAttached(normalized);
        }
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
