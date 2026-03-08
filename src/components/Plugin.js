import Container from "./Container";
import PluginUI from "./ui/PluginUI";
import PropertyEvent from "./event/PropertyEvent";
import PluginRuntimeSupport, {resolvePluginName} from "./PluginRuntimeSupport";

export default class Plugin extends Container {

    constructor() {
        super();
        this.plugin = null;
        this.visible = false;
        this.runtimeSupport = new PluginRuntimeSupport(this);
    }

    getName() {
        let name = resolvePluginName(this.getPlugin());
        return name != null ? name : "Plugin";
    }

    getType() {
        return "system";
    }

    setPlugin(plugin) {
        let oldValue = this.plugin;
        if (oldValue === plugin) {
            return false;
        }
        this.plugin = plugin;

        if (this.ui == null && plugin != null) {
            this.setUI(PluginUI.createUi(this));
        }

        let evt = new PropertyEvent(this, "PLUGIN_CHANGED", oldValue, plugin);
        this.contextSupport.getSupport(this).executeEvent(evt);
        return true;
    }

    getPlugin() {
        return this.plugin;
    }

    getTitle() {
        let plugin = this.getPlugin();
        if (plugin != null && typeof plugin.getTitle === "function") {
            return plugin.getTitle();
        }
        return this.getName();
    }

    setIcon(svg) {
        let plugin = this.getPlugin();
        if (plugin != null && Reflect.has(plugin, "setIcon")) {
            plugin.setIcon(svg);
        }
    }

    getIcon() {
        let plugin = this.getPlugin();
        let fallbackName = this.getName();

        if (plugin == null || !Reflect.has(plugin, "getIcon")) {
            return "<div>" + fallbackName[0] + "</div>";
        }

        let icon = plugin.getIcon();
        if (typeof icon === "string" && icon.length > 0) {
            return icon;
        }

        return "<div>" + fallbackName[0] + "</div>";
    }

}
