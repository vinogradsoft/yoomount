import SessionManager from "./SessionManager";
import DependencyFactory from "../bootstrap/DependencyFactory";

export default class PluginLoader {

    constructor(pluginStorage) {
        this.sender;
        this.pluginStorage = pluginStorage;
        this.sessionManager;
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
            let dependencyFactory = new DependencyFactory();

            if (dependency.hasOwnProperty('js')) {
                dependencyFactory.create(dependency.js, 'script')
            }

            if (dependency.hasOwnProperty('css')) {
                dependencyFactory.create(dependency.css, 'link')
            }
        }
    }

    createScriptPlugin(event) {
        let scriptElement = document.createElement('script');
        let selfItem = event.meta.self;
        let entries = Object.entries(selfItem);

        for (let [qualifiedName, value] of entries) {
            if (value === "noValue") {
                scriptElement.setAttribute(qualifiedName, "");
            } else {
                scriptElement.setAttribute(qualifiedName, value);
            }
        }

        document.head.append(scriptElement);
        return scriptElement;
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
        let plugin = window[event.meta.name];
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
                let js = dependency.js;
                let max = js.length;
                for (let i = 0; i < max; i++) {
                    let item = js[i];
                  //  $('head').find('script[src="' + item.src + '"]').remove();
                    document.head.querySelector('script[src="' + item.src + '"]').remove();
                }
            }

            if (dependency.hasOwnProperty('css')) {
                let css = dependency.css;
                let maxCss = css.length;
                for (let i = 0; i < maxCss; i++) {
                    let item = css[i];
                    //$('head').find('link[href="' + item.href + '"]').remove();
                    document.head.querySelector('link[href="' + item.href + '"]').remove();
                }
            }
        }

        let pluginSrc = event.meta.self.src;
        document.head.querySelector('script[src="' + pluginSrc + '"]').remove()
        //$('head').find('script[src="' + pluginSrc + '"]').remove();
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
        let value = eval(meta.name);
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