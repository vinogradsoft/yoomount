export default class BusPluginRegistry {

    constructor(pluginInstanceRegistry, pluginInstanceResolver, busRouter) {
        this.pluginInstanceRegistry = pluginInstanceRegistry;
        this.pluginInstanceResolver = pluginInstanceResolver;
        this.busRouter = busRouter;
        this.autoSubscribedPlugins = new WeakSet();
    }

    register(plugin) {
        this.pluginInstanceRegistry.register(plugin);
        this.busRouter.registerPlugin(plugin);
        this.autoSubscribeDeclaredMessages(plugin);
        return plugin;
    }

    unregister(plugin) {
        let currentPlugin = this.resolveExistingPlugin(plugin);
        if (currentPlugin == null) {
            return null;
        }

        this.autoUnsubscribeDeclaredMessages(currentPlugin);
        this.busRouter.unregisterPlugin(currentPlugin);
        return this.pluginInstanceRegistry.remove(currentPlugin);
    }

    update(plugin) {
        let currentPlugin = this.resolveExistingPlugin(plugin);
        if (currentPlugin == null) {
            let pluginId = this.pluginInstanceRegistry.resolvePluginId(plugin);
            throw new Error(pluginId + " plugin update failed because such a plugin is not registered!");
        }

        this.autoUnsubscribeDeclaredMessages(currentPlugin);
        this.pluginInstanceRegistry.replace(plugin);
        this.busRouter.replacePlugin(currentPlugin, plugin);
        this.autoSubscribeDeclaredMessages(plugin);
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

    shouldAutoSubscribeDeclaredMessages(plugin) {
        return plugin != null
            && typeof plugin.getType === "function"
            && plugin.getType() === "system";
    }

    autoSubscribeDeclaredMessages(plugin) {
        if (!this.shouldAutoSubscribeDeclaredMessages(plugin)
            || this.busRouter == null
            || typeof this.busRouter.subscribeDeclaredMessages !== "function") {
            return false;
        }

        this.busRouter.subscribeDeclaredMessages(plugin);
        this.autoSubscribedPlugins.add(plugin);
        return true;
    }

    autoUnsubscribeDeclaredMessages(plugin) {
        if (plugin == null
            || !this.autoSubscribedPlugins.has(plugin)
            || this.busRouter == null
            || typeof this.busRouter.unsubscribeMessage !== "function"
            || typeof this.busRouter.resolveSubscribedRouteDescriptors !== "function") {
            return false;
        }

        let routes = this.busRouter.resolveSubscribedRouteDescriptors(plugin);
        for (let i = 0; i < routes.length; i++) {
            this.busRouter.unsubscribeMessage(plugin, routes[i].name, routes[i]);
        }
        this.autoSubscribedPlugins.delete(plugin);
        return true;
    }
}
