export default class BusPluginRegistry {

    constructor(pluginStorage, busRouter) {
        this.pluginStorage = pluginStorage;
        this.busRouter = busRouter;
    }

    register(plugin) {
        this.busRouter.registerPlugin(plugin);
        this.pluginStorage.store(plugin);
        return plugin;
    }

    unregister(plugin) {
        let currentPlugin = this.resolveExistingPlugin(plugin);
        if (currentPlugin == null) {
            return null;
        }

        this.busRouter.unregisterPlugin(currentPlugin);
        return this.pluginStorage.remove(currentPlugin);
    }

    update(plugin) {
        let currentPlugin = this.resolveExistingPlugin(plugin);
        if (currentPlugin == null) {
            let pluginName = this.pluginStorage.resolvePluginName(plugin);
            throw new Error(pluginName + " plugin update failed because such a plugin is not registered!");
        }

        this.busRouter.replacePlugin(currentPlugin, plugin);
        this.pluginStorage.replace(plugin);
        return plugin;
    }

    resolveExistingPlugin(plugin) {
        if (typeof plugin !== "string" && this.pluginStorage.isStored(plugin)) {
            return plugin;
        }

        let pluginName = this.pluginStorage.resolvePluginName(plugin);
        if (pluginName == null) {
            return null;
        }

        return this.pluginStorage.getPluginByName(pluginName);
    }
}
