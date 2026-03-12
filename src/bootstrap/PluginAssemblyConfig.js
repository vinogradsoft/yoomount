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

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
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

    return {
        pluginId: pluginId,
        activation: {
            eager: eager
        },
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
        assembly.push({
            pluginId: definition.pluginId,
            activation: {
                eager: definition.runtime.lazyLoad !== true
            },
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
                activation: {
                    eager: definition.runtime.lazyLoad !== true
                },
                placementArea: null,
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
