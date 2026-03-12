export default class BusPluginRegistry {

    constructor(pluginInstanceRegistry, pluginInstanceResolver, busRouter) {
        this.pluginInstanceRegistry = pluginInstanceRegistry;
        this.pluginInstanceResolver = pluginInstanceResolver;
        this.busRouter = busRouter;
    }

    register(plugin) {
        this.pluginInstanceRegistry.register(plugin);
        this.busRouter.registerPlugin(plugin);
        return plugin;
    }

    unregister(plugin) {
        let currentPlugin = this.resolveExistingPlugin(plugin);
        if (currentPlugin == null) {
            return null;
        }

        this.busRouter.unregisterPlugin(currentPlugin);
        return this.pluginInstanceRegistry.remove(currentPlugin);
    }

    update(plugin) {
        let currentPlugin = this.resolveExistingPlugin(plugin);
        if (currentPlugin == null) {
            let pluginId = this.pluginInstanceRegistry.resolvePluginId(plugin);
            throw new Error(pluginId + " plugin update failed because such a plugin is not registered!");
        }

        this.pluginInstanceRegistry.replace(plugin);
        this.busRouter.replacePlugin(currentPlugin, plugin);
        return plugin;
    }

    getRegisteredPlugin(plugin) {
        return this.resolveExistingPlugin(plugin);
    }

    resolveExistingPlugin(plugin) {
        let storedPlugin = this.pluginInstanceRegistry.getStoredInstance(plugin);
        if (storedPlugin != null) {
            return storedPlugin;
        }

        return this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolve === "function"
            ? this.pluginInstanceResolver.resolve(plugin)
            : null;
    }
}
