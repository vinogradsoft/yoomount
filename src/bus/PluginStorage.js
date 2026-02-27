import StorageEvent from "../components/event/StorageEvent";

export default class PluginStorage {

    constructor() {
        this.plugins = [];
        this.storageChangeListeners = [];
    }

    registerPlugin(plugin) {
        this.plugins.push(plugin);
        let event = new StorageEvent(this, 'REGISTER', {plugin: plugin});
        this.fireRegisterPlugin(event);
    }

    unregisterPlugin(plugin) {
        let idx = this.resolvePluginIndex(plugin);
        if (idx === -1) {
            return null;
        }

        let removed = this.plugins.splice(idx, 1)[0];
        let event = new StorageEvent(this, 'UNREGISTER', {plugin: removed});
        this.fireUnregisterPlugin(event);
        return removed;
    }

    updatePlugin(plugin) {
        let name = this.resolvePluginName(plugin);
        if (name == null) {
            throw new Error('Plugin update failed because plugin name is not resolved!');
        }

        let idx = this.plugins.findIndex(i => this.resolvePluginName(i) === name);
        if (idx === -1) {
            throw new Error(name + ' plugin update failed because such a plugin is not registered!');
        }

        let removed = this.plugins.splice(idx, 1, plugin)[0];
        let event = new StorageEvent(this, 'UPDATE', {removed: removed, plugin: plugin});
        this.fireUpdatePlugin(event);
    }

    getPluginByName(name) {
        if (typeof name !== 'string' || name.length < 1) {
            return null;
        }

        let idx = this.plugins.findIndex(i => this.resolvePluginName(i) === name);
        if (idx === -1) {
            return null;
        }
        return this.plugins[idx];
    }

    isRegister(plugin) {
        return this.plugins.findIndex(i => i === plugin) >= 0;
    }

    addStorageListener(listener) {
        if (this.storageChangeListeners.findIndex(i => i === listener) !== -1) {
            return;
        }
        this.storageChangeListeners.push(listener);
    }

    removeStorageListener(listener) {
        let idx = this.storageChangeListeners.findIndex(i => i === listener);
        if (idx === -1) {
            return;
        }
        this.storageChangeListeners.splice(idx, 1);
    }

    fireRegisterPlugin(e) {
        let max = this.storageChangeListeners.length;
        for (let i = 0; i < max; i++) {
            let listener = this.storageChangeListeners[i];
            if (listener != null && typeof listener.register === 'function') {
                listener.register(e);
            }
        }
    }

    fireUnregisterPlugin(e) {
        let max = this.storageChangeListeners.length;
        for (let i = 0; i < max; i++) {
            let listener = this.storageChangeListeners[i];
            if (listener != null && typeof listener.unregister === 'function') {
                listener.unregister(e);
            }
        }
    }

    fireUpdatePlugin(e) {
        let max = this.storageChangeListeners.length;
        for (let i = 0; i < max; i++) {
            let listener = this.storageChangeListeners[i];
            if (listener != null && typeof listener.update === 'function') {
                listener.update(e);
            }
        }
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
        let idx = this.plugins.findIndex(i => i === plugin);
        if (idx !== -1) {
            return idx;
        }

        let name = this.resolvePluginName(plugin);
        if (name == null) {
            return -1;
        }

        return this.plugins.findIndex(i => this.resolvePluginName(i) === name);
    }

}
