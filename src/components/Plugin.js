import Container from "./Container";
import PluginUI from "./ui/PluginUI";
import PropertyEvent from "./event/PropertyEvent";
import PluginRuntimeSupport, {resolvePluginName} from "./PluginRuntimeSupport";
import HostedPluginDefinitionSupport from "./HostedPluginDefinitionSupport";

export default class Plugin extends Container {

    constructor() {
        super();
        this.plugin = null;
        this.visible = false;
        this.hostedPlugin = new HostedPluginDefinitionSupport(this);
        this.runtimeSupport = new PluginRuntimeSupport(this);
        this.hostContextProvider = null;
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

    setHostContextProvider(provider = null) {
        this.hostContextProvider = typeof provider === "function"
            ? provider
            : null;
        return this.hostContextProvider;
    }

    getHostContext(plugin = null) {
        return this.hostContextProvider != null
            ? this.hostContextProvider(this, plugin)
            : null;
    }

    setPluginDefinition(pluginDefinition = null) {
        let oldValue = this.getPluginDefinition();
        let nextValue = this.hostedPlugin.setPluginDefinition(pluginDefinition);
        if (oldValue === nextValue) {
            return false;
        }

        let event = new PropertyEvent(this, "PLUGIN_DEFINITION_CHANGED", oldValue, nextValue);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getPluginDefinition() {
        return this.hostedPlugin.getPluginDefinition();
    }

    setRuntimeProfile(runtimeProfile = null) {
        let oldValue = this.getRuntimeProfile();
        let nextValue = this.hostedPlugin.setRuntimeProfile(runtimeProfile);
        if (oldValue === nextValue) {
            return false;
        }

        let event = new PropertyEvent(this, "RUNTIME_PROFILE_CHANGED", oldValue, nextValue);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getRuntimeProfile() {
        return this.hostedPlugin.getRuntimeProfile();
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
