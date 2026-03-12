import {DECLARE_PLUGIN_DEFINITION} from "../bus/DeferredPluginMessageNames";
import {CREATE_MENU_ITEMS, createPlatformUiJobMessage} from "../bus/PlatformUiMessageNames";
import {
    createRuntimeJobMessage,
    REGISTER_PLUGIN,
    SESSION_FINAL,
    SESSION_INIT
} from "../bus/RuntimeMessageNames";
import {normalizePluginAssemblyConfig} from "./PluginAssemblyConfig";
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
        return definitionCatalog.requireDefinition(pluginId);
    }

    resolveAssemblyDefinition(definition, pluginAssemblyEntry) {
        let resolvedDefinition = cloneValue(definition);
        let eager = pluginAssemblyEntry != null
            && pluginAssemblyEntry.activation != null
            && pluginAssemblyEntry.activation.eager === true;

        if (resolvedDefinition.runtime == null || typeof resolvedDefinition.runtime !== "object") {
            resolvedDefinition.runtime = {};
        }

        if (eager) {
            resolvedDefinition.runtime.lazyLoad = false;
        }

        let overrides = pluginAssemblyEntry != null && pluginAssemblyEntry.overrides != null && typeof pluginAssemblyEntry.overrides === "object"
            ? pluginAssemblyEntry.overrides
            : null;
        if (overrides == null) {
            return resolvedDefinition;
        }

        if (overrides.runtime != null && typeof overrides.runtime === "object") {
            resolvedDefinition.runtime = {
                ...resolvedDefinition.runtime,
                ...cloneValue(overrides.runtime)
            };
        }

        if (resolvedDefinition.registerMeta == null || typeof resolvedDefinition.registerMeta !== "object") {
            resolvedDefinition.registerMeta = {};
        }

        if (overrides.loader != null && typeof overrides.loader === "object") {
            resolvedDefinition.registerMeta.loader = cloneValue(overrides.loader);
        }

        if (overrides.self != null && typeof overrides.self === "object") {
            resolvedDefinition.registerMeta.self = cloneValue(overrides.self);
        }

        if (overrides.dependency != null && typeof overrides.dependency === "object") {
            resolvedDefinition.registerMeta.dependency = cloneValue(overrides.dependency);
        }

        return resolvedDefinition;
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

        let meta = cloneValue(definition.registerMeta);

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
        return createPlatformUiJobMessage(CREATE_MENU_ITEMS, {
            menus: cloneValue(menus),
            placementArea: pluginAssemblyEntry != null ? pluginAssemblyEntry.placementArea : null,
            pluginId: pluginId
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
