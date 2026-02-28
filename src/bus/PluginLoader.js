import SessionManager from "./SessionManager";
import DependencyFactory from "../bootstrap/DependencyFactory";
import GlobalPluginResolver from "./GlobalPluginResolver";

export default class PluginLoader {

    constructor(pluginStorage, dependencyFactory = new DependencyFactory(), pluginResolver = new GlobalPluginResolver()) {
        this.sender;
        this.pluginStorage = pluginStorage;
        this.sessionManager;
        this.dependencyFactory = dependencyFactory;
        this.pluginResolver = pluginResolver;
    }

    getName() {
        return 'PluginLoader';
    }

    setSender(sender) {
        this.sender = sender;
        this.sessionManager = new SessionManager(this.sender);
    }

    getAcceptMessageMap() {
        return {
            SESSION_INIT: this.sessionInit,
            SESSION_FINAL: this.sessionFinal,
            REGISTER_PLUGIN: this.register,
            UPDATE_PLUGIN: this.update
        };
    }

    /**
     *
     * @returns {string[]}
     */
    getSendMessageMap() {
        return [
            'SESSION_START',
            'SESSION_END',
            'REGISTER_START',
            'REGISTER_COMPLETE',
            'LOAD_ERROR',
            'UPDATE_START',
            'UPDATE_COMPLETE'
        ];
    }

    sessionInit(event) {
        this.sessionManager.sessionInit(event);
    }

    sessionFinal(event) {
        this.sessionManager.sessionFinal(event);
    }

    processLoad(event) {
        this.createDependency(event);
        let scriptPlugin = this.createScriptPlugin(event);
        var loader = this;
        var meta = event;

        scriptPlugin.onload = function (e) {
            loader.processRegister(e, meta, this);
        };

        scriptPlugin.onerror = function (e) {
            loader.processLoadError(e, meta, this);
        };
    }

    createDependency(event) {
        if (event.meta.hasOwnProperty('dependency')) {
            let dependency = event.meta.dependency;

            if (dependency.hasOwnProperty('js')) {
                this.dependencyFactory.create(dependency.js, 'script');
            }

            if (dependency.hasOwnProperty('css')) {
                this.dependencyFactory.create(dependency.css, 'link');
            }
        }
    }

    createScriptPlugin(event) {
        return this.dependencyFactory.createOne(event.meta.self, 'script');
    }

    processLoadError(e, event, src) {
        let meta = event.meta;
        src.onload = null;
        src.onerror = null;

        this.sender.sendMessage({
            head: 'job',
            body: {
                name: 'LOAD_ERROR',
                meta: meta,
                priority: 1
            }
        });
        this.sessionManager.activity(event);
    }

    processRegister(e, event, src) {
        let plugin = this.pluginResolver.resolve(event.meta.name);
        src.onload = null;
        src.onerror = null;
        this.pluginStorage.registerPlugin(plugin);

        this.sender.sendMessage({
            head: 'job',
            body: {
                name: 'REGISTER_COMPLETE',
                meta: event.meta,
                priority: 1
            }
        });
        this.sessionManager.activity(event);
    }

    register(event) {
        setTimeout(function (e, loader) {
            loader.processLoad(e);
        }, 0, event, this);

        this.sessionManager.addTask(event);

        this.sender.sendMessage({
            head: 'job',
            body: {
                name: 'REGISTER_START',
                meta: event.meta,
                priority: 1
            }
        });
    }

    processRemove(event) {
        if (event.meta.hasOwnProperty('dependency')) {
            let dependency = event.meta.dependency;
            if (dependency.hasOwnProperty('js')) {
                this.dependencyFactory.remove(dependency.js, 'script');
            }

            if (dependency.hasOwnProperty('css')) {
                this.dependencyFactory.remove(dependency.css, 'link');
            }
        }

        this.dependencyFactory.removeOne(event.meta.self, 'script');
        this.createDependency(event);
        let scriptPlugin = this.createScriptPlugin(event);
        var loader = this;
        var meta = event;
        scriptPlugin.onload = function (e) {
            loader.processUpdate(e, meta, this);
        };
        scriptPlugin.onerror = function (e) {
            loader.processLoadError(e, meta, this);
        };
    }

    processUpdate(e, event, src) {
        let meta = event.meta;
        let value = this.pluginResolver.resolve(meta.name);
        src.onload = null;
        src.onerror = null;
        this.pluginStorage.updatePlugin(value);

        this.sender.sendMessage({
            head: 'job',
            body: {
                name: 'UPDATE_COMPLETE',
                meta: meta,
                priority: 1
            }
        });
        this.sessionManager.activity(event);
    }

    update(e) {
        setTimeout(function (e, loader) {
            loader.processRemove(e);
        }, 0, e, this);
        this.sessionManager.addTask(e);
        this.sender.sendMessage({
            head: 'job',
            body: {
                name: 'UPDATE_START',
                meta: e.meta,
                priority: 1
            }
        });
    }

}
