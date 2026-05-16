import PluginDefinitionCatalog from "./PluginDefinitionCatalog";
import {resolvePluginDefinitionInstanceId} from "../bus/PluginDefinitionDescriptor";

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

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolveAssemblyEntryInstanceId(entry = null) {
    if (entry == null || typeof entry !== "object") {
        return null;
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
        || resolveString(overrideRuntime != null ? overrideRuntime.instanceName : null);
}

function createAssemblyTarget(pluginId, instanceId = null) {
    return {
        pluginId: pluginId,
        instanceId: instanceId
    };
}

function normalizeAssemblyPresentation(entry = null) {
    let presentation = entry != null && entry.presentation != null && typeof entry.presentation === "object"
        ? cloneValue(entry.presentation)
        : {};
    let placementArea = resolveString(presentation.placementArea)
        || resolveString(entry != null ? entry.placementArea : null);

    if (placementArea != null) {
        presentation.placementArea = placementArea;
    } else {
        delete presentation.placementArea;
    }

    return presentation;
}

function normalizeAssemblyEntry(entry, definitionCatalog = null) {
    let pluginId = resolveString(entry != null ? entry.pluginId : null);
    if (pluginId == null) {
        return null;
    }

    let definition = definitionCatalog instanceof PluginDefinitionCatalog
        ? definitionCatalog.getDefinition(pluginId)
        : null;
    let eager = entry != null
        && entry.activation != null
        && typeof entry.activation.eager === "boolean"
        ? entry.activation.eager
        : definition != null
            ? definition.runtime.lazyLoad !== true
            : true;
    let instanceId = resolveAssemblyEntryInstanceId(entry) || resolvePluginDefinitionInstanceId(definition);

    return {
        pluginId: pluginId,
        instanceId: instanceId,
        target: createAssemblyTarget(pluginId, instanceId),
        activation: {
            eager: eager
        },
        presentation: normalizeAssemblyPresentation(entry),
        placementArea: resolveString(entry != null ? entry.placementArea : null),
        menus: Array.isArray(entry != null ? entry.menus : null)
            ? cloneValue(entry.menus)
            : [],
        overrides: entry != null && entry.overrides != null && typeof entry.overrides === "object"
            ? cloneValue(entry.overrides)
            : {}
    };
}

function normalizeLegacyPluginAssembly(pluginConfigs) {
    let catalog = new PluginDefinitionCatalog(pluginConfigs);
    let definitions = catalog.getDefinitions();
    let assembly = [];

    for (let i = 0; i < pluginConfigs.length; i++) {
        let definition = definitions[i];
        let rawEntry = pluginConfigs[i];
        let instanceId = resolveAssemblyEntryInstanceId(rawEntry) || resolvePluginDefinitionInstanceId(definition);
        assembly.push({
            pluginId: definition.pluginId,
            instanceId: instanceId,
            target: createAssemblyTarget(definition.pluginId, instanceId),
            activation: {
                eager: definition.runtime.lazyLoad !== true
            },
            presentation: normalizeAssemblyPresentation(rawEntry),
            placementArea: resolveString(rawEntry != null ? rawEntry.placementArea : null),
            menus: Array.isArray(rawEntry != null ? rawEntry.menus : null)
                ? cloneValue(rawEntry.menus)
                : [],
            overrides: {}
        });
    }

    return {
        catalog: catalog,
        assembly: assembly
    };
}

function resolveCatalogInputs(pluginsConfig) {
    if (pluginsConfig == null || typeof pluginsConfig !== "object") {
        return [];
    }

    if (pluginsConfig.catalog instanceof PluginDefinitionCatalog) {
        return pluginsConfig.catalog.getDefinitions();
    }

    return Array.isArray(pluginsConfig.catalog)
        ? pluginsConfig.catalog
        : [];
}

function resolveAssemblyInputs(pluginsConfig) {
    if (pluginsConfig == null || typeof pluginsConfig !== "object") {
        return [];
    }

    return Array.isArray(pluginsConfig.assembly)
        ? pluginsConfig.assembly
        : [];
}

export function normalizePluginAssemblyConfig(pluginsConfig = null) {
    if (pluginsConfig instanceof PluginDefinitionCatalog) {
        return {
            catalog: pluginsConfig,
            assembly: pluginsConfig.getDefinitions().map((definition) => ({
                pluginId: definition.pluginId,
                instanceId: resolvePluginDefinitionInstanceId(definition),
                target: createAssemblyTarget(definition.pluginId, resolvePluginDefinitionInstanceId(definition)),
                activation: {
                    eager: definition.runtime.lazyLoad !== true
                },
                placementArea: null,
                presentation: {},
                menus: [],
                overrides: {}
            }))
        };
    }

    if (Array.isArray(pluginsConfig)) {
        return normalizeLegacyPluginAssembly(pluginsConfig);
    }

    let catalog = new PluginDefinitionCatalog(resolveCatalogInputs(pluginsConfig));
    let assemblyInputs = resolveAssemblyInputs(pluginsConfig);
    let assembly = assemblyInputs.length > 0
        ? assemblyInputs
            .map((entry) => normalizeAssemblyEntry(entry, catalog))
            .filter(Boolean)
        : catalog.getDefinitions().map((definition) => normalizeAssemblyEntry({
            pluginId: definition.pluginId
        }, catalog));

    return {
        catalog: catalog,
        assembly: assembly
    };
}
