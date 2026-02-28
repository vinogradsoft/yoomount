import DependencyFactory from "../bootstrap/DependencyFactory";
import {getModulePluginRegistry} from "./ModulePluginRegistry";

export default class DomModulePluginLoadStrategy {

    constructor(dependencyFactory = new DependencyFactory(), modulePluginRegistry = getModulePluginRegistry()) {
        this.dependencyFactory = dependencyFactory;
        this.modulePluginRegistry = modulePluginRegistry;
    }

    load(event, onLoad, onError) {
        this.modulePluginRegistry.clear(event.meta.name);
        this.createDependency(event.meta);
        return this.createScript(event.meta.self, onLoad, onError, event);
    }

    reload(event, onLoad, onError) {
        this.remove(event.meta);
        return this.load(event, onLoad, onError);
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

    createScript(selfDescriptor, onLoad, onError, event) {
        let descriptor = Object.assign({}, selfDescriptor, {type: 'module'});
        let scriptElement = this.dependencyFactory.createOne(descriptor, 'script');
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
                this.dependencyFactory.remove(dependency.js, 'script');
            }

            if (dependency.hasOwnProperty('css')) {
                this.dependencyFactory.remove(dependency.css, 'link');
            }
        }

        this.modulePluginRegistry.clear(meta.name);
        this.dependencyFactory.removeOne(meta.self, 'script');
    }
}
