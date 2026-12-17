import SessionManager from "./SessionManager";
import PluginLoadStrategySelector from "./PluginLoadStrategySelector";
import {createExternalPluginInstance} from "./ExternalPluginEntryRuntime";
import {createDerivedBusMessageMeta} from "./BusMessageTrace";
import {
    createProvisioningTarget,
    normalizeProvisioningMeta,
    resolveProvisioningInstanceId,
    resolveProvisioningPluginId
} from "./PluginProvisioningMeta";
import {
    createRuntimeJobMessage,
    LOAD_ERROR,
    REGISTER_COMPLETE,
    REGISTER_PLUGIN,
    REGISTER_START,
    SESSION_END,
    SESSION_FINAL,
    SESSION_INIT,
    SESSION_START,
    UPDATE_COMPLETE,
    UPDATE_PLUGIN,
    UPDATE_START,
    resolveRuntimeMessageDescriptor
} from "./RuntimeMessageNames";

function normalizeLoaderLifecycleMeta(input = null) {
    return createDerivedBusMessageMeta(normalizeProvisioningMeta(input));
}

export default class PluginLoader {

    constructor(pluginRegistry, strategySelector = new PluginLoadStrategySelector(), pluginDefinitionRegistry = null) {
        this.sender;
        this.pluginRegistry = pluginRegistry;
        this.sessionManager;
        this.strategySelector = strategySelector;
        this.pluginDefinitionRegistry = pluginDefinitionRegistry;
    }

    getName() {
        return 'PluginLoader';
    }

    dispose() {
        this.disposed = true;
        this.strategySelector.dispose?.();
    }

    setSender(sender) {
        this.sender = sender;
        this.sessionManager = new SessionManager(this.sender);
    }

    getTransportMessageDescriptors() {
        return {
            accept: {
                [SESSION_INIT]: resolveRuntimeMessageDescriptor(SESSION_INIT),
                [SESSION_FINAL]: resolveRuntimeMessageDescriptor(SESSION_FINAL),
                [REGISTER_PLUGIN]: resolveRuntimeMessageDescriptor(REGISTER_PLUGIN),
                [UPDATE_PLUGIN]: resolveRuntimeMessageDescriptor(UPDATE_PLUGIN)
            },
            publish: {
                [SESSION_START]: resolveRuntimeMessageDescriptor(SESSION_START),
                [SESSION_END]: resolveRuntimeMessageDescriptor(SESSION_END),
                [REGISTER_START]: resolveRuntimeMessageDescriptor(REGISTER_START),
                [REGISTER_COMPLETE]: resolveRuntimeMessageDescriptor(REGISTER_COMPLETE),
                [LOAD_ERROR]: resolveRuntimeMessageDescriptor(LOAD_ERROR),
                [UPDATE_START]: resolveRuntimeMessageDescriptor(UPDATE_START),
                [UPDATE_COMPLETE]: resolveRuntimeMessageDescriptor(UPDATE_COMPLETE)
            },
            subscribe: {}
        };
    }

    getTransportHandlers() {
        return {
            accept: {
                [SESSION_INIT]: this.sessionInit,
                [SESSION_FINAL]: this.sessionFinal,
                [REGISTER_PLUGIN]: this.register,
                [UPDATE_PLUGIN]: this.update
            },
            subscribe: {}
        };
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
        if (this.disposed) return;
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
        let meta = normalizeLoaderLifecycleMeta(details == null
            ? event.meta
            : Object.assign({}, event.meta, {loadError: details}));
        this.sender.sendMessage(createRuntimeJobMessage(LOAD_ERROR, meta, {
            priority: 1
        }));
    }

    createLoadErrorDetails(event, src, phase, code, strategyRecord, extra = {}) {
        let fallbackAssetSrc = event != null && event.meta != null && event.meta.self != null
            ? event.meta.self.src
            : null;
        return Object.assign({
            code: code,
            phase: phase,
            target: createProvisioningTarget(event),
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
        if (this.disposed) return;
        strategyRecord.strategy.clear(src);
        this.emitLoadError(event, this.createLoadErrorDetails(event, src, phase, 'SCRIPT_LOAD_ERROR', strategyRecord, {
            eventType: e != null && typeof e.type === 'string' ? e.type : null
        }));
        this.sessionManager.activity(event);
    }

    resolvePlugin(event, src, phase, strategyRecord) {
        strategyRecord.strategy.clear(src);
        let entryPoint = strategyRecord.strategy.resolve(event);
        if (entryPoint == null) {
            this.emitLoadError(event, this.createLoadErrorDetails(event, src, phase, 'PLUGIN_GLOBAL_NOT_FOUND', strategyRecord));
            this.sessionManager.activity(event);
            return null;
        }

        try {
            return createExternalPluginInstance(entryPoint, {
                pluginId: resolveProvisioningPluginId(event),
                definition: this.resolveDefinition(event),
                event: event
            });
        } catch (error) {
            this.emitLoadError(event, this.createLoadErrorDetails(
                event,
                src,
                phase,
                typeof error.code === "string" ? error.code : "PLUGIN_ENTRY_INVALID",
                strategyRecord,
                {
                    message: error != null && typeof error.message === "string"
                        ? error.message
                        : String(error)
                }
            ));
            this.sessionManager.activity(event);
            return null;
        }
    }

    resolveDefinition(event) {
        let pluginId = resolveProvisioningPluginId(event);
        if (pluginId == null
            || this.pluginDefinitionRegistry == null
            || typeof this.pluginDefinitionRegistry.getDefinition !== "function") {
            return null;
        }

        let instanceId = resolveProvisioningInstanceId(event);
        return this.pluginDefinitionRegistry.getDefinition(instanceId != null
            ? {
                pluginId: pluginId,
                instanceId: instanceId
            }
            : pluginId);
    }

    processRegister(e, event, src, strategyRecord) {
        if (this.disposed) return;
        let plugin = this.resolvePlugin(event, src, 'register', strategyRecord);
        if (plugin == null) {
            return;
        }
        let currentPlugin = this.pluginRegistry.getRegisteredPlugin(plugin);
        if (currentPlugin != null
            && typeof currentPlugin.isDeferredEndpoint === "function"
            && currentPlugin.isDeferredEndpoint()) {
            this.pluginRegistry.update(plugin);
        } else {
            this.pluginRegistry.register(plugin);
        }

        this.sender.sendMessage(createRuntimeJobMessage(REGISTER_COMPLETE, normalizeLoaderLifecycleMeta(event.meta), {
            priority: 1
        }));
        this.sessionManager.activity(event);
    }

    register(event) {
        setTimeout(function (e, loader) {
            loader.processLoad(e);
        }, 0, event, this);

        this.sessionManager.addTask(event);

        this.sender.sendMessage(createRuntimeJobMessage(REGISTER_START, normalizeLoaderLifecycleMeta(event.meta), {
            priority: 1
        }));
    }

    processRemove(event) {
        if (this.disposed) return;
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
        if (this.disposed) return;
        let meta = normalizeLoaderLifecycleMeta(event.meta);
        let value = this.resolvePlugin(event, src, 'update', strategyRecord);
        if (value == null) {
            return;
        }
        this.pluginRegistry.update(value);

        this.sender.sendMessage(createRuntimeJobMessage(UPDATE_COMPLETE, meta, {
            priority: 1
        }));
        this.sessionManager.activity(event);
    }

    update(e) {
        setTimeout(function (e, loader) {
            loader.processRemove(e);
        }, 0, e, this);
        this.sessionManager.addTask(e);
        this.sender.sendMessage(createRuntimeJobMessage(UPDATE_START, normalizeLoaderLifecycleMeta(e.meta), {
            priority: 1
        }));
    }

}
