import DependencyFactory from "../bootstrap/DependencyFactory";
import GlobalPluginResolver from "./GlobalPluginResolver";

export default class LegacyDomPluginLoadStrategy {

    constructor(dependencyFactory = new DependencyFactory(), pluginResolver = new GlobalPluginResolver()) {
        this.dependencyFactory = dependencyFactory;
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
        return this.pluginResolver.resolve(event.meta.name);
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
        let scriptElement = this.dependencyFactory.createOne(selfDescriptor, 'script');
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

        this.dependencyFactory.removeOne(meta.self, 'script');
    }
}
