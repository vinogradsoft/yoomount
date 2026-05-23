import PropertySupport from "./PropertySupport";

let contextSupportInstance = null;
export default class ContextSupport {

    constructor() {
        if (!contextSupportInstance) {
            this.ID_CHANGED = 'ID_CHANGED';
            this.UI_CHANGED = 'UI_CHANGED';
            this.UI_INSTALLED = 'UI_INSTALLED';
            this.UI_UNINSTALLED = 'UI_UNINSTALLED';
            this.COMPONENT_ADDED = 'COMPONENT_ADDED';
            this.COMPONENT_REMOVED = 'COMPONENT_REMOVED';
            this.COMPONENT_INDEX_CHANGED = 'COMPONENT_INDEX_CHANGED';
            this.HTML_CHANGED = 'HTML_CHANGED';
            this.MODEL_CHANGED = 'MODEL_CHANGED';
            this.MENU_MANAGER_CHANGED = 'MENU_MANAGER_CHANGED';
            this.HIERARCHY_MANAGER_CHANGED = 'HIERARCHY_MANAGER_CHANGED';
            this.COMPONENT_PARENT_CHANGED = 'COMPONENT_PARENT_CHANGED';
            this.COMPONENT_PLUGIN_CHANGED = 'COMPONENT_PLUGIN_CHANGED';
            this.SELECTED_MODEL_CHANGED = 'SELECTED_MODEL_CHANGED';
            this.SLOT_MODEL_CHANGED = 'SLOT_MODEL_CHANGED';
            this.SIZE_MODE_CHANGED = 'SIZE_MODE_CHANGED';
            this.SELECT = 'SELECT';
            this.HOVER = 'HOVER';
            this.SELECTED_HOVER = 'SELECTED_HOVER';
            this.DOWN = 'DOWN';
            this.RENDERER_ADDED = 'RENDERER_ADDED';
            this.LAYOUT_MANAGER_CHANGED = 'LAYOUT_MANAGER_CHANGED';
            this.BOUNDS_CHANGED = 'BOUNDS_CHANGED';
            this.LOCATION_CHANGED = 'LOCATION_CHANGED';
            this.supports = new WeakMap();
            contextSupportInstance = this;
        }
        return contextSupportInstance;
    }

    getSupport(comp) {
        if (typeof this.supports === "undefined") {
            this.supports = new WeakMap();
        }
        if (!this.supports.has(comp)) {
            let support = new PropertySupport();
            this.supports.set(comp, support);
            return support;
        }
        return this.supports.get(comp);
    }

}
