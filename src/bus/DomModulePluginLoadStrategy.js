import DependencyFactory from "../bootstrap/DependencyFactory";
import {getModulePluginRegistry} from "./ModulePluginRegistry";

export default class DomModulePluginLoadStrategy {

    constructor(dependencyFactory = new DependencyFactory(), modulePluginRegistry = getModulePluginRegistry()) {
        this.dependencyFactory = dependencyFactory;
        this.modulePluginRegistry = modulePluginRegistry;
        this.loadedScripts = new Map();
    }

    load(event, onLoad, onError) {
        this.modulePluginRegistry.clear(event.meta.name);
        this.createDependency(event.meta);
        return this.mountScript(event, false, onLoad, onError);
    }

    reload(event, onLoad, onError) {
        this.remove(event.meta);
        this.modulePluginRegistry.clear(event.meta.name);
        this.createDependency(event.meta);
        return this.mountScript(event, true, onLoad, onError);
    }

    resolve(event) {
        return this.modulePluginRegistry.resolve(event.meta.name);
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
            this.dependencyFactory.create(dependency.js, 'script');
        }

        if (dependency.hasOwnProperty('css')) {
            this.dependencyFactory.create(dependency.css, 'link');
        }
    }

    async mountScript(event, reload, onLoad, onError) {
        try {
            let record = await this.resolveScriptRecord(event.meta, reload);
            this.loadedScripts.set(event.meta.name, record);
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
        let scriptElement = this.dependencyFactory.createOne(descriptor, 'script');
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
        url.searchParams.set('__ch_module_reload__', String(Date.now()));
        return {
            descriptor: Object.assign({}, descriptor, {src: url.toString()}),
            revokeUrl: null
        };
    }

    remove(meta) {
        if (meta.hasOwnProperty('dependency')) {
            let dependency = meta.dependency;
            if (dependency.hasOwnProperty('js')) {
                this.dependencyFactory.remove(dependency.js, 'script');
            }

            if (dependency.hasOwnProperty('css')) {
                this.dependencyFactory.remove(dependency.css, 'link');
            }
        }

        this.modulePluginRegistry.clear(meta.name);
        let record = this.loadedScripts.get(meta.name);
        let descriptor = record != null ? record.descriptor : meta.self;
        this.dependencyFactory.removeOne(descriptor, 'script');
        if (record != null && typeof record.revokeUrl === 'string' && record.revokeUrl.length > 0) {
            URL.revokeObjectURL(record.revokeUrl);
        }
        this.loadedScripts.delete(meta.name);
    }
}
