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

    getTabId() {
        let api = this.getTabApi();
        if (api == null || typeof api.getTabId !== "function") {
            return null;
        }
        return api.getTabId();
    }

    selectTab() {
        let api = this.getTabApi();
        return api != null && typeof api.select === "function"
            ? api.select()
            : false;
    }

    closeTab() {
        let api = this.getTabApi();
        return api != null && typeof api.close === "function"
            ? api.close()
            : false;
    }

    setTabTitle(title) {
        let api = this.getTabApi();
        return api != null && typeof api.setTitle === "function"
            ? api.setTitle(title)
            : false;
    }

    setTabIcon(icon) {
        let api = this.getTabApi();
        return api != null && typeof api.setIcon === "function"
            ? api.setIcon(icon)
            : false;
    }

    setTabTooltip(tooltip) {
        let api = this.getTabApi();
        return api != null && typeof api.setTooltip === "function"
            ? api.setTooltip(tooltip)
            : false;
    }

    setTabClosable(closable) {
        let api = this.getTabApi();
        return api != null && typeof api.setClosable === "function"
            ? api.setClosable(closable)
            : false;
    }

    setTabDirty(dirty) {
        let api = this.getTabApi();
        return api != null && typeof api.setDirty === "function"
            ? api.setDirty(dirty)
            : false;
    }

    setTabEnabled(enabled) {
        let api = this.getTabApi();
        return api != null && typeof api.setEnabled === "function"
            ? api.setEnabled(enabled)
            : false;
    }

    updateTab(patch) {
        let api = this.getTabApi();
        return api != null && typeof api.update === "function"
            ? api.update(patch)
            : false;
    }

    getTabDescriptor() {
        let api = this.getTabApi();
        return api != null && typeof api.getDescriptor === "function"
            ? api.getDescriptor()
            : null;
    }

    setCommandRuntime(commandRuntime) {
        this.commandRuntime = commandRuntime || null;
        return this.commandRuntime;
    }

    getCommandRuntime() {
        return this.commandRuntime;
    }

    executeCommand(commandInput) {
        let runtime = this.getCommandRuntime();
        if (runtime == null) {
            return null;
        }
        if (typeof runtime.execute === "function") {
            return runtime.execute(commandInput);
        }
        if (typeof runtime.dispatch === "function") {
            return runtime.dispatch("execute", commandInput, null);
        }
        return null;
    }

    setTaskRuntime(taskRuntime) {
        this.taskRuntime = taskRuntime || null;
        return this.taskRuntime;
    }

    getTaskRuntime() {
        return this.taskRuntime;
    }

    runTask(taskInput) {
        let runtime = this.getTaskRuntime();
        if (runtime == null) {
            return null;
        }
        if (typeof runtime.run === "function") {
            return runtime.run(taskInput);
        }
        if (typeof runtime.dispatch === "function") {
            return runtime.dispatch("run", taskInput, null);
        }
        return null;
    }

    setUndoRuntime(undoRuntime) {
        this.undoRuntime = undoRuntime || null;
        return this.undoRuntime;
    }

    getUndoRuntime() {
        return this.undoRuntime;
    }

    captureUndo(input = null) {
        let runtime = this.getUndoRuntime();
        return runtime != null && typeof runtime.dispatch === "function"
            ? runtime.dispatch("capture", input, null)
            : null;
    }

    canUndo(input = null) {
        let runtime = this.getUndoRuntime();
        return runtime != null && typeof runtime.dispatch === "function"
            ? runtime.dispatch("canUndo", input, null)
            : false;
    }

    canRedo(input = null) {
        let runtime = this.getUndoRuntime();
        return runtime != null && typeof runtime.dispatch === "function"
            ? runtime.dispatch("canRedo", input, null)
            : false;
    }

    undo(input = null) {
        let runtime = this.getUndoRuntime();
        return runtime != null && typeof runtime.dispatch === "function"
            ? runtime.dispatch("undo", input, null)
            : null;
    }

    redo(input = null) {
        let runtime = this.getUndoRuntime();
        return runtime != null && typeof runtime.dispatch === "function"
            ? runtime.dispatch("redo", input, null)
            : null;
    }

    getCurrentUndoSnapshot(input = null) {
        let runtime = this.getUndoRuntime();
        return runtime != null && typeof runtime.dispatch === "function"
            ? runtime.dispatch("getCurrentSnapshot", input, null)
            : null;
    }

}
