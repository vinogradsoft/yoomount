import StorageEvent from "../components/event/StorageEvent";

export default class PluginStorage {

    constructor() {
        this.plugins = [];
        this.storageChangeListeners = [];
    }

    registerPlugin(plugin) {
        this.plugins.push(plugin);
        let e = new StorageEvent(this, 'REGISTER', {plugin: plugin});
        this.fireRegisterPlugin(e);
    }

    unregisterPlugin(plugin) {
        this.plugins.push(plugin);
        let e = new StorageEvent(this, 'UNREGISTER', {plugin: plugin});
        this.fireRegisterPlugin(e);
    }

    updatePlugin(plugin) {
        let name = plugin.getName();
        var idx = this.plugins.findIndex(i => i.getName() === name);
        if (idx === -1) {
            throw new Error(name + ' plugin update failed because such a plugin is not registered!');
        }

        let removed = this.plugins.splice(idx, 1, plugin)[0];
        let e = new StorageEvent(this, 'UPDATE', {removed: removed, plugin: plugin});
        this.fireUpdatePlugin(e);
    }

    getPluginByName(name) {
        var idx = this.plugins.findIndex(i => i.getName() === name);
        if (idx === -1) {
            return null;
        }
        return this.plugins[idx];
    }

    isRegister(plugin) {
        var idx = this.plugins.findIndex(i => i === plugin);
        if (idx === -1) {
            return false;
        }
        return true;
    }

    addStorageListener(listener) {
        var idx = this.storageChangeListeners.findIndex(i => i === listener);
        if (idx != -1) {
            return;
        }
        this.storageChangeListeners.push(listener);
    }

    removeStorageListener(listener) {
        var idx = this.storageChangeListeners.findIndex(i => i === listener);
        if (idx === -1) {
            return;
        }
        this.storageChangeListeners.splice(idx, 1);
    }

    fireRegisterPlugin(e) {
        let max = this.storageChangeListeners.length;
        for (var i = 0; i < max; i++) {
            this.storageChangeListeners[i].register(e);
        }
    }

    fireUnregisterPlugin(e) {
        let max = this.storageChangeListeners.length;
        for (var i = 0; i < max; i++) {
            this.storageChangeListeners[i].unregister(e);
        }
    }

    fireUpdatePlugin(e) {
        let max = this.storageChangeListeners.length;
        for (var i = 0; i < max; i++) {
            this.storageChangeListeners[i].update(e);
        }
    }

}