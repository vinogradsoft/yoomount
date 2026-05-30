const CONTENT_SWITCH_STRATEGIES = Object.freeze({
    RETAIN_MOUNTED: "retain-mounted",
    ACTIVE_MOUNTED: "active-mounted",
    SHARED_EDITOR: "shared-editor"
});

function isHostedComponent(component) {
    return component != null
        && typeof component === "object"
        && typeof component.getParent === "function";
}

function normalizeStrategy(strategy) {
    if (strategy === CONTENT_SWITCH_STRATEGIES.ACTIVE_MOUNTED) {
        return CONTENT_SWITCH_STRATEGIES.ACTIVE_MOUNTED;
    }
    if (strategy === CONTENT_SWITCH_STRATEGIES.SHARED_EDITOR) {
        return CONTENT_SWITCH_STRATEGIES.SHARED_EDITOR;
    }
    return CONTENT_SWITCH_STRATEGIES.RETAIN_MOUNTED;
}

function applyHostedContentContext(component, context) {
    if (!isHostedComponent(component)) {
        return false;
    }

    if (typeof component.setActiveContext === "function") {
        component.setActiveContext(context);
        return true;
    }
    if (typeof component.setContext === "function") {
        component.setContext(context);
        return true;
    }
    if (typeof component.updateContext === "function") {
        component.updateContext(context);
        return true;
    }
    if (typeof component.onContextChanged === "function") {
        component.onContextChanged(context);
        return true;
    }

    return false;
}

export {CONTENT_SWITCH_STRATEGIES, applyHostedContentContext};

export default class TabContentHost {

    constructor({owner = null} = {}) {
        this.owner = owner;
        this.contentByTabId = new Map();
        this.activeTabId = null;
        this.tabApiFactory = null;
        this.contextFactory = null;
        this.sharedEditorComponent = null;
        this.tabApiBindings = new Map();
    }

    setOwner(owner) {
        this.owner = owner || null;
        return this.owner;
    }

    getOwner() {
        return this.owner;
    }

    setSharedEditorComponent(component = null) {
        this.sharedEditorComponent = isHostedComponent(component) ? component : null;
        return this.sharedEditorComponent;
    }

    getSharedEditorComponent() {
        return this.sharedEditorComponent;
    }

    setTabApiFactory(factory = null) {
        this.tabApiFactory = typeof factory === "function" ? factory : null;
        return this.tabApiFactory;
    }

    setContextFactory(factory = null) {
        this.contextFactory = typeof factory === "function" ? factory : null;
        return this.contextFactory;
    }

    register(tabId, component) {
        if (typeof tabId !== "string" || tabId.length < 1 || !isHostedComponent(component)) {
            return false;
        }

        let existing = this.contentByTabId.get(tabId) || null;
        if (existing === component) {
            return true;
        }

        if (existing != null) {
            this.unbindTabApi(tabId, existing);
        }

        this.contentByTabId.set(tabId, component);
        this.ensureTabApiBinding(tabId, component);
        return true;
    }

    unregister(tabId) {
        if (typeof tabId !== "string" || tabId.length < 1) {
            return null;
        }

        let component = this.contentByTabId.get(tabId) || null;
        if (component == null) {
            return null;
        }

        this.contentByTabId.delete(tabId);
        this.unbindTabApi(tabId, component);

        if (this.activeTabId === tabId) {
            this.activeTabId = null;
        }

        return component;
    }

    has(tabId) {
        return this.contentByTabId.has(tabId);
    }

    get(tabId) {
        return this.contentByTabId.get(tabId) || null;
    }

    getTabIds() {
        return Array.from(this.contentByTabId.keys());
    }

    getContentComponents() {
        return Array.from(this.contentByTabId.values()).filter(isHostedComponent);
    }

    activate(tabId) {
        this.activeTabId = typeof tabId === "string" && tabId.length > 0 ? tabId : null;
        return this.activeTabId;
    }

    deactivate(tabId = null) {
        if (typeof tabId === "string" && tabId.length > 0) {
            if (this.activeTabId !== tabId) {
                return false;
            }
        }

        this.activeTabId = null;
        return true;
    }

    getActiveTabId() {
        return this.activeTabId;
    }

    sync({
             activeTabId = null,
             strategy = CONTENT_SWITCH_STRATEGIES.RETAIN_MOUNTED,
             tabApiFactory = null,
             contextFactory = null,
             sharedEditorComponent
         } = {}) {
        if (typeof tabApiFactory === "function") {
            this.setTabApiFactory(tabApiFactory);
        }
        if (typeof contextFactory === "function") {
            this.setContextFactory(contextFactory);
        }
        if (typeof sharedEditorComponent !== "undefined") {
            this.setSharedEditorComponent(sharedEditorComponent);
        }

        this.activate(activeTabId);

        let entries = Array.from(this.contentByTabId.entries());
        for (let i = 0; i < entries.length; i++) {
            let entry = entries[i];
            this.ensureTabApiBinding(entry[0], entry[1]);
        }

        let normalizedStrategy = normalizeStrategy(strategy);
        if (normalizedStrategy === CONTENT_SWITCH_STRATEGIES.ACTIVE_MOUNTED) {
            return this.createActiveMountedState();
        }
        if (normalizedStrategy === CONTENT_SWITCH_STRATEGIES.SHARED_EDITOR) {
            return this.createSharedEditorState();
        }

        return this.createRetainMountedState();
    }

    createRetainMountedState() {
        let entries = Array.from(this.contentByTabId.entries());
        let mountedComponents = new Set();
        let visibilityByComponent = new Map();
        let contextByComponent = this.createContextMap(entries);

        for (let i = 0; i < entries.length; i++) {
            let tabId = entries[i][0];
            let component = entries[i][1];

            mountedComponents.add(component);
            visibilityByComponent.set(component, this.activeTabId != null && tabId === this.activeTabId);
        }

        return {
            mountedComponents: mountedComponents,
            visibilityByComponent: visibilityByComponent,
            contextByComponent: contextByComponent,
            sharedEditorComponent: null,
            sharedEditorMounted: false,
            sharedEditorVisible: false,
            sharedEditorContext: null
        };
    }

    createActiveMountedState() {
        let entries = Array.from(this.contentByTabId.entries());
        let mountedComponents = new Set();
        let visibilityByComponent = new Map();
        let contextByComponent = this.createContextMap(entries);

        for (let i = 0; i < entries.length; i++) {
            let tabId = entries[i][0];
            let component = entries[i][1];
            let active = this.activeTabId != null && tabId === this.activeTabId;

            if (active) {
                mountedComponents.add(component);
            }
            visibilityByComponent.set(component, active);
        }

        return {
            mountedComponents: mountedComponents,
            visibilityByComponent: visibilityByComponent,
            contextByComponent: contextByComponent,
            sharedEditorComponent: null,
            sharedEditorMounted: false,
            sharedEditorVisible: false,
            sharedEditorContext: null
        };
    }

    createSharedEditorState() {
        let sharedEditor = this.getSharedEditorComponent();
        if (!isHostedComponent(sharedEditor)) {
            return this.createActiveMountedState();
        }

        let entries = Array.from(this.contentByTabId.entries());
        let visibilityByComponent = new Map();
        for (let i = 0; i < entries.length; i++) {
            visibilityByComponent.set(entries[i][1], false);
        }

        let activeComponent = this.activeTabId != null ? this.get(this.activeTabId) : null;

        let context = null;
        if (this.contextFactory != null && this.activeTabId != null) {
            context = this.contextFactory(this.activeTabId, activeComponent);
        }

        return {
            mountedComponents: new Set(),
            visibilityByComponent: visibilityByComponent,
            contextByComponent: new Map(),
            sharedEditorComponent: sharedEditor,
            sharedEditorMounted: true,
            sharedEditorVisible: activeComponent != null,
            sharedEditorContext: context
        };
    }

    createContextMap(entries = []) {
        let contextByComponent = new Map();
        if (this.contextFactory == null) {
            return contextByComponent;
        }

        for (let i = 0; i < entries.length; i++) {
            let tabId = entries[i][0];
            let component = entries[i][1];
            contextByComponent.set(component, this.contextFactory(tabId, component));
        }

        return contextByComponent;
    }

    clear() {
        let entries = Array.from(this.contentByTabId.entries());
        for (let i = 0; i < entries.length; i++) {
            let tabId = entries[i][0];
            let component = entries[i][1];
            this.unbindTabApi(tabId, component);
        }

        this.contentByTabId.clear();
        this.tabApiBindings.clear();
        this.activeTabId = null;
        return true;
    }

    ensureTabApiBinding(tabId, component) {
        if (!isHostedComponent(component)) {
            return false;
        }

        let binding = this.tabApiBindings.get(tabId) || null;
        if (binding != null && binding.component === component) {
            return true;
        }

        this.unbindTabApi(tabId, binding != null ? binding.component : null);

        let api = this.tabApiFactory != null ? this.tabApiFactory(tabId) : null;
        if (api == null || typeof api !== "object") {
            return false;
        }

        if (typeof component.setTabApi === "function") {
            component.setTabApi(api);
        } else if (typeof component.onTabApiAttached === "function") {
            component.onTabApiAttached(api);
        }

        this.tabApiBindings.set(tabId, {
            component: component,
            api: api
        });
        return true;
    }

    unbindTabApi(tabId, component = null) {
        let binding = this.tabApiBindings.get(tabId) || null;
        let target = component || (binding != null ? binding.component : null);
        let api = binding != null ? binding.api : null;

        if (target == null || typeof target !== "object") {
            this.tabApiBindings.delete(tabId);
            return false;
        }

        if (typeof target.clearTabApi === "function") {
            target.clearTabApi();
        } else if (typeof target.setTabApi === "function") {
            target.setTabApi(null);
        } else if (typeof target.onTabApiDetached === "function") {
            target.onTabApiDetached(api);
        }

        this.tabApiBindings.delete(tabId);
        return true;
    }

}
