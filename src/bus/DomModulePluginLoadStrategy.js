import DocumentHeadAssetLoader from "../bootstrap/DocumentHeadAssetLoader";
import {getModulePluginRegistry} from "./ModulePluginRegistry";
import {resolveProvisioningPluginId} from "./PluginProvisioningMeta";

export default class DomModulePluginLoadStrategy {

    constructor(assetLoader = new DocumentHeadAssetLoader(), modulePluginRegistry = getModulePluginRegistry()) {
        this.assetLoader = assetLoader;
        this.modulePluginRegistry = modulePluginRegistry;
        this.loadedScripts = new Map();
    }

    load(event, onLoad, onError) {
        this.modulePluginRegistry.clear(resolveProvisioningPluginId(event));
        this.createDependency(event.meta);
        return this.mountScript(event, false, onLoad, onError);
    }

    reload(event, onLoad, onError) {
        this.remove(event.meta);
        this.modulePluginRegistry.clear(resolveProvisioningPluginId(event));
        this.createDependency(event.meta);
        return this.mountScript(event, true, onLoad, onError);
    }

    resolve(event) {
        return this.modulePluginRegistry.resolve(resolveProvisioningPluginId(event));
    }

    clear(element) {
        if (element == null) {
            return;
        }
        element.onload = null;
        element.onerror = null;
    }

    createDependency(meta) {
        if (!meta.hasOwnProperty('dependency')) {
            return;
        }

        let dependency = meta.dependency;

        if (dependency.hasOwnProperty('js')) {
            this.assetLoader.appendAll(dependency.js, 'script');
        }

        if (dependency.hasOwnProperty('css')) {
            this.assetLoader.appendAll(dependency.css, 'link');
        }
    }

    async mountScript(event, reload, onLoad, onError) {
        try {
            let record = await this.resolveScriptRecord(event.meta, reload);
            this.loadedScripts.set(resolveProvisioningPluginId(event), record);
            return this.createScript(record.descriptor, onLoad, onError, event);
        } catch (error) {
            onError({
                type: 'error',
                reason: error != null && typeof error.message === 'string' ? error.message : String(error)
            }, event, null);
            return null;
        }
    }

    createScript(descriptor, onLoad, onError, event) {
        let scriptElement = this.assetLoader.append(descriptor, 'script');
        scriptElement.onload = function (domEvent) {
            onLoad(domEvent, event, scriptElement);
        };
        scriptElement.onerror = function (domEvent) {
            onError(domEvent, event, scriptElement);
        };
        return scriptElement;
    }

    async resolveScriptRecord(meta, reload) {
        let descriptor = Object.assign({}, meta.self, {type: 'module'});
        if (!reload) {
            return {descriptor, revokeUrl: null};
        }

        let src = descriptor.src;
        if (typeof src !== 'string' || src.length < 1) {
            return {descriptor, revokeUrl: null};
        }

        if (src.startsWith('blob:')) {
            let response = await fetch(src);
            let blob = await response.blob();
            let nextUrl = URL.createObjectURL(blob);
            return {
                descriptor: Object.assign({}, descriptor, {src: nextUrl}),
                revokeUrl: nextUrl
            };
        }

        let url = new URL(src, document.baseURI);
        url.searchParams.set('__ym_module_reload__', String(Date.now()));
        return {
            descriptor: Object.assign({}, descriptor, {src: url.toString()}),
            revokeUrl: null
        };
    }

    remove(meta) {
        let pluginId = resolveProvisioningPluginId(meta);
        if (meta.hasOwnProperty('dependency')) {
            let dependency = meta.dependency;
            if (dependency.hasOwnProperty('js')) {
                this.assetLoader.removeAll(dependency.js, 'script');
            }

            if (dependency.hasOwnProperty('css')) {
                this.assetLoader.removeAll(dependency.css, 'link');
            }
        }

        this.modulePluginRegistry.clear(pluginId);
        let record = this.loadedScripts.get(pluginId);
        let descriptor = record != null ? record.descriptor : meta.self;
        this.assetLoader.remove(descriptor, 'script');
        if (record != null && typeof record.revokeUrl === 'string' && record.revokeUrl.length > 0) {
            URL.revokeObjectURL(record.revokeUrl);
        }
        this.loadedScripts.delete(pluginId);
    }
}
