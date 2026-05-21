import ComponentUI from "./ComponentUI";
import $ from "../../utils/DOMUtils.js";

var ui = null;
export default class PluginUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new PluginUI();
            return ui;
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return null;
    }

    subscribeToTheme(component) {
        // PluginUI opts out of theme changes — HTML comes from the plugin itself
    }

    installUI(component) {
        component.addComponentChangeListener(this);
        component.addPropertyChangeListener(this.compHandler);
        component.addDocumentChangedListener(this.handler);
        let id = this.createId();
        component.setId('cmln-' + id);
        this.installListeners(component);
        component.setLayoutManager(this.layoutManager);
        component.setHierarchyManager(this.hierarchyManager);
        this.installModels(component);
        this.createHtml(component);
    }

    uninstallUI(component) {
        component.removeComponentChangeListener(this);
        component.removePropertyChangeListener(this.compHandler);
        component.removeDocumentChangedListener(this.handler);
        this.uninstallListeners(component);
    }

    createHtml(component) {
        let plugin = component.getPlugin();
        component.html = $(plugin.getHtml()).attr('id', component.getId());
    }

    /**
     * Return native DOM element for external plugin code that expects DOM APIs.
     */
    getHtml(component) {
        let domEl;
        if (component.isDocumentInserted()) {
            domEl = document.getElementById(component.getId());
        } else {
            // Return the native element from DomElement
            domEl = component.html ? component.html.get() : null;
        }
        return domEl;
    }

    getDefaultRoleSelector(component, role) {
        let plugin = component.getPlugin();
        if (Reflect.has(plugin, 'getIndicateChilds')) {
            return plugin.getIndicateChilds();
        }
        return '';
    }
}
