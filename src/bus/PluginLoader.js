import CssFactory from "../bootstrap/CssFactory";
import SessionManager from "./SessionManager";
import $ from "jquery";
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

    sessionInit(e) {
        this.sessionManager.sessionInit(e);
    }

    sessionFinal(e) {
        this.sessionManager.sessionFinal(e);
    }

    processLoad(e) {
        this.createDependency(e);
        let scriptPlugin = this.createScriptPlugin(e);
        var loader = this;
        var meta = e;

        scriptPlugin.onload = function (e) {
            loader.processRegister(e, meta, this);
        };

        scriptPlugin.onerror = function (e) {
            loader.processLoadError(e, meta, this);
        };
    }

    createDependency(e) {
        if (e.meta.hasOwnProperty('dependency')) {
            let dependency = e.meta.dependency;
            let cssFactory = new CssFactory();
            cssFactory.create(dependency);
            if (dependency.hasOwnProperty('js')) {

                var script = document.createElement('script');
                let js = dependency.js;
                let max = js.length;
                for (var i = 0; i < max; i++) {
                    let item = js[i];

                    for (var key in item) {
                        let value = item[key];
                        if (value === "noValue") {
                            script.setAttribute(key, "");
                        } else {
                            script.setAttribute(key, value);
                        }
                    }
                    document.head.append(script);
                }
            }
        }
    }

    createScriptPlugin(e) {
        let selfScript = document.createElement('script');
        let selfItem = e.meta.self;
        let entries = Object.entries(selfItem);
        for (let [keySelf, value] of entries) {
            if (value === "noValue") {
                selfScript.setAttribute(keySelf, "");
            } else {
                selfScript.setAttribute(keySelf, value);
            }
        }

        document.head.append(selfScript);
        return selfScript;
    }

    processLoadError(e, event, scr) {
        let meta = event.meta;
        scr.onload = null;
        scr.onerror = null;

        let message = {
            head: 'job',
            body: {
                name: 'LOAD_ERROR',
                meta: meta,
                priority: 1
            }
        };
        this.sender.sendMessage(message);
        this.sessionManager.activity(event);
    }

    processRegister(e, event, scr) {
        let scrPlugin = window[event.meta.name];
        scr.onload = null;
        scr.onerror = null;
        this.pluginStorage.registerPlugin(scrPlugin);

        let message = {
            head: 'job',
            body: {
                name: 'REGISTER_COMPLETE',
                meta: event.meta,
                priority: 1
            }
        };
        this.sender.sendMessage(message);
        this.sessionManager.activity(event);
    }

    register(e) {
        setTimeout(function (e, loader) {
            loader.processLoad(e);
        }, 0, e, this);

        this.sessionManager.addTask(e);

        this.sender.sendMessage({
            head: 'job',
            body: {
                name: 'REGISTER_START',
                meta: e.meta,
                priority: 1
            }
        });
    }

    processRemove(e) {
        if (e.meta.hasOwnProperty('dependency')) {
            let dependency = e.meta.dependency;
            if (dependency.hasOwnProperty('js')) {
                let js = dependency.js;
                let max = js.length;
                for (let i = 0; i < max; i++) {
                    let item = js[i];
                    $('head').find('script[src="' + item.src + '"]').remove();
                }
            }

            if (dependency.hasOwnProperty('css')) {
                let css = dependency.css;
                let maxCss = css.length;
                for (let i = 0; i < maxCss; i++) {
                    let item = css[i];
                    $('head').find('link[href="' + item.href + '"]').remove();
                }
            }
        }

        let pluginSrc = e.meta.self.src;
        $('head').find('script[src="' + pluginSrc + '"]').remove();
        this.createDependency(e);
        let scriptPlugin = this.createScriptPlugin(e);
        var loader = this;
        var meta = e;
        scriptPlugin.onload = function (e) {
            loader.processUpdate(e, meta, this);
        };
        scriptPlugin.onerror = function (e) {
            loader.processLoadError(e, meta, this);
        };
    }

    processUpdate(e, event, scr) {
        let meta = event.meta;
        var value = eval(meta.name);
        scr.onload = null;
        scr.onerror = null;
        this.pluginStorage.updatePlugin(value);
        let message = {
            head: 'job',
            body: {
                name: 'UPDATE_COMPLETE',
                meta: meta,
                priority: 1
            }
        };
        this.sender.sendMessage(message);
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