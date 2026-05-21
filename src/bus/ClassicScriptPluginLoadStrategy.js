import DocumentHeadAssetLoader from "../bootstrap/DocumentHeadAssetLoader";
import GlobalPluginResolver from "./GlobalPluginResolver";
import {resolveProvisioningPluginId} from "./PluginProvisioningMeta";

export default class ClassicScriptPluginLoadStrategy {

    constructor(assetLoader = new DocumentHeadAssetLoader(), pluginResolver = new GlobalPluginResolver()) {
        this.assetLoader = assetLoader;
        this.pluginResolver = pluginResolver;
    }

    load(event, onLoad, onError) {
        this.createDependency(event.meta);
        return this.createScript(event.meta.self, onLoad, onError, event);
    }

    reload(event, onLoad, onError) {
        this.remove(event.meta);
        return this.load(event, onLoad, onError);
    }

    resolve(event) {
        return this.pluginResolver.resolve(resolveProvisioningPluginId(event));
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

    createScript(selfDescriptor, onLoad, onError, event) {
        let scriptElement = this.assetLoader.append(selfDescriptor, 'script');
        scriptElement.onload = function (domEvent) {
            onLoad(domEvent, event, scriptElement);
        };
        scriptElement.onerror = function (domEvent) {
            onError(domEvent, event, scriptElement);
        };
        return scriptElement;
    }

    remove(meta) {
        if (meta.hasOwnProperty('dependency')) {
            let dependency = meta.dependency;
            if (dependency.hasOwnProperty('js')) {
                this.assetLoader.removeAll(dependency.js, 'script');
            }

            if (dependency.hasOwnProperty('css')) {
                this.assetLoader.removeAll(dependency.css, 'link');
            }
        }

        this.assetLoader.remove(meta.self, 'script');
    }
}
