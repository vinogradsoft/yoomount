export default class PluginStorage {

    constructor() {
        this.plugins = [];
    }

    store(plugin) {
        this.plugins.push(plugin);
        return plugin;
    }

    remove(plugin) {
        let idx = this.resolvePluginIndex(plugin);
        if (idx === -1) {
            return null;
        }
        return this.plugins.splice(idx, 1)[0];
    }

    replace(plugin) {
        let name = this.resolvePluginName(plugin);
        if (name == null) {
            throw new Error('Plugin update failed because plugin name is not resolved!');
        }

        let idx = this.plugins.findIndex((item) => this.resolvePluginName(item) === name);
        if (idx === -1) {
            throw new Error(name + ' plugin update failed because such a plugin is not registered!');
        }

        return this.plugins.splice(idx, 1, plugin)[0];
    }

    getPluginByName(name) {
        if (typeof name !== 'string' || name.length < 1) {
            return null;
        }

        let idx = this.plugins.findIndex((item) => this.resolvePluginName(item) === name);
        if (idx === -1) {
            return null;
        }
        return this.plugins[idx];
    }

    isStored(plugin) {
        return this.resolvePluginIndex(plugin) !== -1;
    }

    resolvePluginName(plugin) {
        if (typeof plugin === 'string') {
            return plugin;
        }

        if (plugin == null || typeof plugin.getName !== 'function') {
            return null;
        }

        let name = plugin.getName();
        if (typeof name !== 'string' || name.length < 1) {
            return null;
        }

        return name;
    }

    resolvePluginIndex(plugin) {
        let idx = this.plugins.findIndex((item) => item === plugin);
        if (idx !== -1) {
            return idx;
        }

        let name = this.resolvePluginName(plugin);
        if (name == null) {
            return -1;
        }

        return this.plugins.findIndex((item) => this.resolvePluginName(item) === name);
    }
}
