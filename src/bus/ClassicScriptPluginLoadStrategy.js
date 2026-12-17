import DocumentHeadAssetLoader from "../bootstrap/DocumentHeadAssetLoader";
import GlobalPluginResolver from "./GlobalPluginResolver";
import {resolveProvisioningInstanceId, resolveProvisioningPluginId} from "./PluginProvisioningMeta";

// A classic script may declare a top-level class only once in a given window.
// The entry point is shared. Each editor still calls its factory with its own context.
const scriptsByWindow = new WeakMap();

export default class ClassicScriptPluginLoadStrategy {

    constructor(assetLoader = new DocumentHeadAssetLoader(), pluginResolver = new GlobalPluginResolver()) {
        this.assetLoader = assetLoader;
        this.pluginResolver = pluginResolver;
        const scope = pluginResolver.scope ?? pluginResolver;
        if (!scriptsByWindow.has(scope)) scriptsByWindow.set(scope, new Map());
        this.scripts = scriptsByWindow.get(scope);
        this.used = new Set();
    }

    dispose() {
        this.disposed = true;
        for (const script of this.used) {
            script.loaders.delete(this.assetLoader);
            const next = script.loaders.values().next().value;
            if (next) this.assetLoader.transfer?.(script.element, next);
        }
        this.assetLoader.dispose?.();
        this.used.clear();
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
            script = {signature, entryPoint: null, loaders: new Set([this.assetLoader])};
            this.createDependency(meta);
            this.used.add(script);
            script.ready = new Promise((resolve, reject) => {
                script.element = this.createScript(meta.self, resolve, reject, event);
            });
            this.scripts.set(pluginId, script);
            const forget = () => {
                if (this.scripts.get(pluginId) === script) this.scripts.delete(pluginId);
            };
            script.ready.then(() => {
                script.entryPoint = this.resolve(event);
                this.clear(script.element);
                if (!script.entryPoint) forget();
            }, () => {
                this.clear(script.element);
                forget();
            });
        }
        if (!this.used.has(script)) {
            this.createDependency(meta);
            script.loaders.add(this.assetLoader);
            this.used.add(script);
        }
        script.ready.then(
            domEvent => { if (!this.disposed) onLoad(domEvent, event, script.element); },
            domEvent => { if (!this.disposed) onError(domEvent, event, script.element); }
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
        if (!Object.hasOwn(meta, 'dependency')) {
            return;
        }

        let dependency = meta.dependency;

        if (Object.hasOwn(dependency, 'js')) {
            this.assetLoader.appendAll(dependency.js, 'script');
        }

        if (Object.hasOwn(dependency, 'css')) {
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
        if (Object.hasOwn(meta, 'dependency')) {
            let dependency = meta.dependency;
            if (Object.hasOwn(dependency, 'js')) {
                this.assetLoader.removeAll(dependency.js, 'script');
            }

            if (Object.hasOwn(dependency, 'css')) {
                this.assetLoader.removeAll(dependency.css, 'link');
            }
        }

        this.assetLoader.remove(meta.self, 'script');
    }
}
