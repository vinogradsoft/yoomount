import Container from "./Container";
import EditorShellUI from "./ui/EditorShellUI";
import {normalizeContextSnapshot} from "./ContextSnapshot";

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

function cloneConfigValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneConfigValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneConfigValue(value[key]);
        }
        return result;
    }

    return value;
}

function createSplitInstanceId(base = null, suffix = "split") {
    let normalizedBase = typeof base === "string" && base.length > 0
        ? base
        : "editorShell";
    let normalizedSuffix = typeof suffix === "string" && suffix.length > 0
        ? suffix
        : "split";
    return normalizedBase + "-" + normalizedSuffix;
}

function createSplitRuntimeContract(component, suffix = "split") {
    let runtime = component != null && typeof component.getRuntimeContractEnvironment === "function"
        ? component.getRuntimeContractEnvironment()
        : null;
    if (runtime == null) {
        return null;
    }

    let cloned = cloneConfigValue(runtime);
    cloned.instanceId = createSplitInstanceId(cloned.instanceId || cloned.pluginId, suffix);
    return cloned;
}

function createSplitContextSnapshot(sourceDescriptor = null, targetContextId = null) {
    if (sourceDescriptor == null || typeof sourceDescriptor !== "object") {
        return null;
    }

    let contextId = typeof targetContextId === "string" && targetContextId.length > 0
        ? targetContextId
        : typeof sourceDescriptor.contextId === "string" && sourceDescriptor.contextId.length > 0
            ? sourceDescriptor.contextId
            : null;
    if (contextId == null) {
        return null;
    }

    let descriptor = cloneConfigValue(sourceDescriptor);
    descriptor.contextId = contextId;

    return {
        tabId: contextId,
        descriptor: descriptor,
        contextData: descriptor.contextData != null && typeof descriptor.contextData === "object"
            ? cloneConfigValue(descriptor.contextData)
            : {}
    };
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
        this.activeContext = normalizeContextSnapshot(context);
        this.syncOwnerContextToChildren();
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
        return normalizeContextSnapshot(this.activeContext);
    }

    insertChild(component, role = null, index = null) {
        let child = super.insertChild(component, role, index);
        this.syncOwnerContextToChild(child);
        return child;
    }

    syncOwnerContextToChildren() {
        let children = typeof this.getChildComponents === "function"
            ? this.getChildComponents()
            : [];
        let handled = false;

        for (let i = 0; i < children.length; i++) {
            handled = this.syncOwnerContextToChild(children[i]) === true || handled;
        }

        return handled;
    }

    syncOwnerContextToChild(child) {
        if (child == null || typeof child.setOwnerContext !== "function") {
            return false;
        }

        return child.setOwnerContext(this.getActiveContext()) === true;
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

    createSplitView({
        targetContextId = null,
        sourceDescriptor = null
    } = {}) {
        let editorChildren = typeof this.getChildrenInRole === "function"
            ? this.getChildrenInRole("editor")
            : [];
        if (!Array.isArray(editorChildren) || editorChildren.length < 1) {
            return null;
        }

        let suffix = typeof targetContextId === "string" && targetContextId.length > 0
            ? targetContextId
            : "split";
        let shell = new EditorShell();
        if (typeof this.getComponentConfigName === "function" && typeof shell.setComponentConfigName === "function") {
            shell.setComponentConfigName(this.getComponentConfigName());
        }
        let runtime = createSplitRuntimeContract(this, suffix);
        if (runtime != null && typeof shell.setRuntimeContract === "function") {
            shell.setRuntimeContract(runtime);
        }
        let splitContext = createSplitContextSnapshot(sourceDescriptor, targetContextId);
        if (splitContext != null) {
            shell.setActiveContext(splitContext);
        }

        for (let i = 0; i < editorChildren.length; i++) {
            let child = editorChildren[i];
            if (child == null || typeof child.createSplitView !== "function") {
                return null;
            }
            let splitChild = child.createSplitView({
                targetContextId: targetContextId,
                sourceDescriptor: sourceDescriptor,
                ownerShell: shell,
                sourceShell: this
            });
            if (splitChild == null) {
                return null;
            }
            shell.addTo("editor", splitChild);
        }

        return shell;
    }

}
