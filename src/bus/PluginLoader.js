import SessionManager from "./SessionManager";
import PluginLoadStrategySelector from "./PluginLoadStrategySelector";

export default class PluginLoader {

    constructor(pluginStorage, strategySelector = new PluginLoadStrategySelector()) {
        this.sender;
        this.pluginStorage = pluginStorage;
        this.sessionManager;
        this.strategySelector = strategySelector;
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

    getSelectedStrategy(event) {
        return this.strategySelector.select(event);
    }

    processLoad(event) {
        let loader = this;
        let strategyRecord = this.getSelectedStrategy(event);
        strategyRecord.strategy.load(event,
            function (domEvent, message, scriptPlugin) {
                loader.processRegister(domEvent, message, scriptPlugin, strategyRecord);
            },
            function (domEvent, message, scriptPlugin) {
                loader.processLoadError(domEvent, message, scriptPlugin, 'register', strategyRecord);
            });
    }

    emitLoadError(event, details) {
        let meta = details == null
            ? event.meta
            : Object.assign({}, event.meta, {loadError: details});
        this.sender.sendMessage({
            head: 'job',
            body: {
                name: 'LOAD_ERROR',
                meta: meta,
                priority: 1
            }
        });
    }

    createLoadErrorDetails(event, src, phase, code, strategyRecord, extra = {}) {
        let fallbackAssetSrc = event != null && event.meta != null && event.meta.self != null
            ? event.meta.self.src
            : null;
        return Object.assign({
            code: code,
            phase: phase,
            pluginName: event.meta.name,
            strategyName: strategyRecord != null ? strategyRecord.name : null,
            requestedStrategyName: strategyRecord != null ? strategyRecord.requestedName : null,
            strategyFallback: strategyRecord != null ? strategyRecord.fallback : false,
            assetSrc: src != null && typeof src.getAttribute === 'function'
                ? src.getAttribute('src')
                : fallbackAssetSrc,
            assetTag: src != null && typeof src.tagName === 'string'
                ? src.tagName.toLowerCase()
                : 'script'
        }, extra);
    }

    processLoadError(e, event, src, phase, strategyRecord) {
        strategyRecord.strategy.clear(src);
        this.emitLoadError(event, this.createLoadErrorDetails(event, src, phase, 'SCRIPT_LOAD_ERROR', strategyRecord, {
            eventType: e != null && typeof e.type === 'string' ? e.type : null
        }));
        this.sessionManager.activity(event);
    }

    resolvePlugin(event, src, phase, strategyRecord) {
        strategyRecord.strategy.clear(src);
        let plugin = strategyRecord.strategy.resolve(event);
        if (plugin != null) {
            return plugin;
        }

        this.emitLoadError(event, this.createLoadErrorDetails(event, src, phase, 'PLUGIN_GLOBAL_NOT_FOUND', strategyRecord));
        this.sessionManager.activity(event);
        return null;
    }

    processRegister(e, event, src, strategyRecord) {
        let plugin = this.resolvePlugin(event, src, 'register', strategyRecord);
        if (plugin == null) {
            return;
        }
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
        let loader = this;
        let strategyRecord = this.getSelectedStrategy(event);
        strategyRecord.strategy.reload(event,
            function (domEvent, message, scriptPlugin) {
                loader.processUpdate(domEvent, message, scriptPlugin, strategyRecord);
            },
            function (domEvent, message, scriptPlugin) {
                loader.processLoadError(domEvent, message, scriptPlugin, 'update', strategyRecord);
            });
    }

    processUpdate(e, event, src, strategyRecord) {
        let meta = event.meta;
        let value = this.resolvePlugin(event, src, 'update', strategyRecord);
        if (value == null) {
            return;
        }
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
