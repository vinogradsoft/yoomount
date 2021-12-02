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
        this.plugins.push(plugin);
        let event = new StorageEvent(this, 'UNREGISTER', {plugin: plugin});
        this.fireRegisterPlugin(event);
    }

    updatePlugin(plugin) {
        let name = plugin.getName();
        let idx = this.plugins.findIndex(i => i.getName() === name);
        if (idx === -1) {
            throw new Error(name + ' plugin update failed because such a plugin is not registered!');
        }

        let removed = this.plugins.splice(idx, 1, plugin)[0];
        let event = new StorageEvent(this, 'UPDATE', {removed: removed, plugin: plugin});
        this.fireUpdatePlugin(event);
    }

    getPluginByName(name) {
        let idx = this.plugins.findIndex(i => i.getName() === name);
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
            this.storageChangeListeners[i].register(e);
        }
    }

    fireUnregisterPlugin(e) {
        let max = this.storageChangeListeners.length;
        for (let i = 0; i < max; i++) {
            this.storageChangeListeners[i].unregister(e);
        }
    }

    fireUpdatePlugin(e) {
        let max = this.storageChangeListeners.length;
        for (let i = 0; i < max; i++) {
            this.storageChangeListeners[i].update(e);
        }
    }

}