import {DECLARE_PLUGIN_DEFINITION} from "../bus/DeferredPluginMessageNames";
import {CREATE_MENU_ITEMS, createPlatformUiJobMessage} from "../bus/PlatformUiMessageNames";
import {
    createRuntimeJobMessage,
    REGISTER_PLUGIN,
    SESSION_FINAL,
    SESSION_INIT
} from "../bus/RuntimeMessageNames";
import {resolvePluginDefinitionInstanceId} from "../bus/PluginDefinitionDescriptor";
import {normalizeProvisioningMeta} from "../bus/PluginProvisioningMeta";
import {
    createEffectivePluginAssemblyDefinition,
    normalizePluginAssemblyConfig
} from "./PluginAssemblyConfig";
import PluginDefinitionCatalog from "./PluginDefinitionCatalog";

function cloneValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneValue(value[key]);
        }
        return result;
    }

    return value;
}

function createSessionId() {
    return "Plugin-" + Math.random().toString(36).slice(2, 14);
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolveAssemblyInstanceId(entry = null, definition = null) {
    if (entry == null || typeof entry !== "object") {
        return resolvePluginDefinitionInstanceId(definition);
    }

    let target = entry.target != null && typeof entry.target === "object"
        ? entry.target
        : null;
    let runtime = entry.runtime != null && typeof entry.runtime === "object"
        ? entry.runtime
        : null;
    let overrides = entry.overrides != null && typeof entry.overrides === "object"
        ? entry.overrides
        : null;
    let overrideRuntime = overrides != null && overrides.runtime != null && typeof overrides.runtime === "object"
        ? overrides.runtime
        : null;

    return resolveString(entry.instanceId)
        || resolveString(entry.instanceName)
        || resolveString(target != null ? target.instanceId : null)
        || resolveString(target != null ? target.instanceName : null)
        || resolveString(runtime != null ? runtime.instanceId : null)
        || resolveString(runtime != null ? runtime.instanceName : null)
        || resolveString(overrideRuntime != null ? overrideRuntime.instanceId : null)
        || resolveString(overrideRuntime != null ? overrideRuntime.instanceName : null)
        || resolvePluginDefinitionInstanceId(definition);
}

function resolveAssemblyPlacementArea(entry = null) {
    let presentation = entry != null && entry.presentation != null && typeof entry.presentation === "object"
        ? entry.presentation
        : null;
    return resolveString(presentation != null ? presentation.placementArea : null);
}

export default class PluginBootstrapPublisher {

    constructor(sender) {
        this.sender = sender;
    }

    publishAll(pluginAssemblyConfig) {
        let normalized = normalizePluginAssemblyConfig(pluginAssemblyConfig);
        let catalog = normalized.catalog instanceof PluginDefinitionCatalog
            ? normalized.catalog
            : new PluginDefinitionCatalog(normalized.catalog);
        let assembly = Array.isArray(normalized.assembly) ? normalized.assembly : [];
        let sessionId = createSessionId();

        this.sendSessionInit(sessionId, assembly.length);
        for (let i = 0; i < assembly.length; i++) {
            this.publish(assembly[i], catalog, sessionId);
        }
        this.sendSessionFinal(sessionId);

        return sessionId;
    }

    publish(pluginAssemblyEntry, definitionCatalog, sessionId) {
        let definition = this.resolveDefinition(pluginAssemblyEntry, definitionCatalog);
        let resolvedDefinition = this.resolveAssemblyDefinition(definition, pluginAssemblyEntry);
        let definitionMessage = this.createDefinitionMessage(resolvedDefinition, pluginAssemblyEntry);
        if (definitionMessage != null) {
            this.sender.sendMessage(definitionMessage);
        }

        let registerMessage = this.createRegisterMessage(resolvedDefinition, sessionId);
        if (registerMessage != null) {
            this.sender.sendMessage(registerMessage);
        }

        let menuMessage = this.createMenuMessage(resolvedDefinition, pluginAssemblyEntry);
        if (menuMessage != null) {
            this.sender.sendMessage(menuMessage);
        }
    }

    resolveDefinition(pluginAssemblyEntry, definitionCatalog) {
        if (!(definitionCatalog instanceof PluginDefinitionCatalog)) {
            throw new Error("PluginBootstrapPublisher requires PluginDefinitionCatalog for assembly publishing");
        }

        let pluginId = pluginAssemblyEntry != null ? pluginAssemblyEntry.pluginId : null;
        let instanceId = resolveAssemblyInstanceId(pluginAssemblyEntry);
        return definitionCatalog.requireDefinition(instanceId != null
            ? {
                pluginId: pluginId,
                instanceId: instanceId
            }
            : pluginId);
    }

    resolveAssemblyDefinition(definition, pluginAssemblyEntry) {
        return createEffectivePluginAssemblyDefinition(definition, pluginAssemblyEntry);
    }

    createDefinitionMessage(definition) {
        if (definition == null) {
            return null;
        }

        return createRuntimeJobMessage(DECLARE_PLUGIN_DEFINITION, definition, {
            priority: 1
        });
    }

    createRegisterMessage(definition, sessionId) {
        if (definition == null || definition.runtime == null || definition.runtime.lazyLoad === true) {
            return null;
        }

        let meta = normalizeProvisioningMeta({
            ...cloneValue(definition.registerMeta),
            target: {
                pluginId: definition.pluginId,
                instanceId: resolvePluginDefinitionInstanceId(definition)
            }
        });

        return createRuntimeJobMessage(REGISTER_PLUGIN, meta, {
            sessionId: sessionId,
            priority: 1
        });
    }

    createMenuMessage(definition, pluginAssemblyEntry) {
        let menus = Array.isArray(pluginAssemblyEntry != null ? pluginAssemblyEntry.menus : null)
            ? pluginAssemblyEntry.menus
            : null;

        if (!Array.isArray(menus) || menus.length === 0) {
            return null;
        }

        let pluginId = definition != null ? definition.pluginId : null;
        let instanceId = resolveAssemblyInstanceId(pluginAssemblyEntry, definition);
        let target = {
            pluginId: pluginId,
            instanceId: instanceId
        };
        return createPlatformUiJobMessage(CREATE_MENU_ITEMS, {
            menus: cloneValue(menus),
            placementArea: resolveAssemblyPlacementArea(pluginAssemblyEntry),
            target: target,
            pluginId: pluginId,
            instanceId: instanceId
        }, {
            priority: 1
        });
    }

    sendSessionInit(sessionId, countActivity) {
        this.sender.sendMessage(createRuntimeJobMessage(SESSION_INIT, {
            id: sessionId,
            countActivity: countActivity
        }, {
            priority: 1
        }));
    }

    sendSessionFinal(sessionId) {
        this.sender.sendMessage(createRuntimeJobMessage(SESSION_FINAL, sessionId, {
            priority: 1
        }));
    }
}
