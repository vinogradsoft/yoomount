import Container from "./Container";
import PluginUI from "./ui/PluginUI";
import PropertyEvent from "./event/PropertyEvent";

export default class Plugin extends Container {

    constructor() {
        super();
        this.plugin = null;
        this.visible = false;
    }

    setSender(sender) {
        this.sender = sender;
    }

    getSender() {
        return this.sender;
    }

    setStateAccept(state) {
        this.stateAccept = state;
    }

    setStateSubscribe(state) {
        this.stateSubscribe = state;
    }

    getStateAccept() {
        return this.stateAccept;
    }

    getStateSubscribe() {
        return this.stateSubscribe;
    }

    setPlugin(plugin) {
        let oldValue = this.plugin;
        this.plugin = plugin;

        if (this.ui == null) {
            this.setUI(PluginUI.createUi(this));
        }

        let evt = new PropertyEvent(this, 'PLUGIN_CHANGED', oldValue, plugin);
        this.contextSupport.getSupport(this).executeEvent(evt);
    }

    getPlugin() {
        return this.plugin;
    }

    getTitle() {
        return this.plugin.getTitle();
    }

    setIcon(svg) {
        if (Reflect.has(this.plugin, 'setIcon')) {
            this.plugin.setIcon(svg);
        }
    }

    getIcon() {
        if (!Reflect.has(this.plugin, 'getIcon')) {
            let name = this.plugin.getName();
            return '<div>' + name[0] + '</div>';
        }

        let icon = this.plugin.getIcon();
        if (icon.length > 0) {
            return this.plugin.getIcon();
        }

        let name = this.plugin.getName();
        return '<div>' + name[0] + '</div>';
    }

}

