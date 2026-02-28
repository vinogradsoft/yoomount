export default class ModulePluginRegistry {

    constructor() {
        this.plugins = new Map();
    }

    register(name, plugin) {
        if (typeof name !== 'string' || name.length < 1) {
            return null;
        }
        this.plugins.set(name, plugin);
        return plugin;
    }

    unregister(name) {
        if (typeof name !== 'string' || name.length < 1) {
            return false;
        }
        return this.plugins.delete(name);
    }

    resolve(name) {
        if (typeof name !== 'string' || name.length < 1) {
            return null;
        }
        return this.plugins.get(name) || null;
    }

    clear(name) {
        this.unregister(name);
    }
}

function isRegistryCandidate(value) {
    return value != null
        && typeof value.register === 'function'
        && typeof value.unregister === 'function'
        && typeof value.resolve === 'function'
        && typeof value.clear === 'function';
}

export function getModulePluginRegistry() {
    if (typeof globalThis === 'undefined') {
        return new ModulePluginRegistry();
    }

    let registry = globalThis.__CH_MODULE_PLUGIN_REGISTRY__;
    if (!isRegistryCandidate(registry)) {
        registry = new ModulePluginRegistry();
        globalThis.__CH_MODULE_PLUGIN_REGISTRY__ = registry;
    }

    globalThis.__CH_REGISTER_MODULE_PLUGIN__ = function (name, plugin) {
        return registry.register(name, plugin);
    };

    globalThis.__CH_UNREGISTER_MODULE_PLUGIN__ = function (name) {
        return registry.unregister(name);
    };

    globalThis.__CH_RESOLVE_MODULE_PLUGIN__ = function (name) {
        return registry.resolve(name);
    };

    return registry;
}
