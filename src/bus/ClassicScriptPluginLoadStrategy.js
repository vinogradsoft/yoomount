import DocumentHeadAssetLoader from "../bootstrap/DocumentHeadAssetLoader";
import GlobalPluginResolver from "./GlobalPluginResolver";
import {resolveProvisioningInstanceId, resolveProvisioningPluginId} from "./PluginProvisioningMeta";

export default class ClassicScriptPluginLoadStrategy {

    constructor(assetLoader = new DocumentHeadAssetLoader(), pluginResolver = new GlobalPluginResolver()) {
        this.assetLoader = assetLoader;
        this.pluginResolver = pluginResolver;
        this.scripts = new Map();
    }

    load(event, onLoad, onError) {
        const {meta} = event;
        const pluginId = resolveProvisioningPluginId(event);
        if (!pluginId || !resolveProvisioningInstanceId(event) || !meta.self.src) {
            this.createDependency(meta);
            return this.createScript(meta.self, onLoad, onError, event);
        }

        // Re-executing a classic bundle would give each view its own module state.
        // Share the script, but keep registration and factory calls per instance.
        const signature = JSON.stringify([meta.self, meta.dependency]);
        let script = this.scripts.get(pluginId);
        if (!script || script.signature !== signature ||
            (script.entryPoint && script.entryPoint !== this.resolve(event))) {
            this.createDependency(meta);
            script = {signature, entryPoint: null};
            script.ready = new Promise((resolve, reject) => {
                script.element = this.createScript(meta.self, resolve, reject, event);
            });
            this.scripts.set(pluginId, script);
            const forget = () => {
                if (this.scripts.get(pluginId) === script) this.scripts.delete(pluginId);
            };
            script.ready.then(() => {
                script.entryPoint = this.resolve(event);
                if (!script.entryPoint) forget();
            }, forget);
        }
        script.ready.then(
            domEvent => onLoad(domEvent, event, script.element),
            domEvent => onError(domEvent, event, script.element)
        );
        return script.element;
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
        this.scripts.delete(resolveProvisioningPluginId(meta));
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
