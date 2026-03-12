import PluginManifestModuleLoader, {
    normalizePluginManifestRef
} from "./PluginManifestModuleLoader";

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

function resolveManifestPluginId(manifest = null) {
    return resolveString(manifest != null
        && manifest.identity != null
        ? manifest.identity.id
        : null);
}

function hasManifestRefs(pluginsConfig = null) {
    let catalog = Array.isArray(pluginsConfig != null ? pluginsConfig.catalog : null)
        ? pluginsConfig.catalog
        : [];

    for (let i = 0; i < catalog.length; i++) {
        if (normalizePluginManifestRef(catalog[i] != null ? catalog[i].manifestRef : null) != null) {
            return true;
        }
    }

    return false;
}

export default class PluginCatalogManifestResolver {

    constructor({
        manifestLoader = null
    } = {}) {
        this.manifestLoader = manifestLoader instanceof PluginManifestModuleLoader
            ? manifestLoader
            : new PluginManifestModuleLoader();
    }

    async resolveJsonObject(jsonObject = {}) {
        if (jsonObject == null || typeof jsonObject !== "object") {
            return {};
        }

        let plugins = jsonObject.plugins;
        if (plugins == null || typeof plugins !== "object" || !hasManifestRefs(plugins)) {
            return jsonObject;
        }

        let nextCatalog = await this.resolveCatalogEntries(plugins.catalog);
        return {
            ...jsonObject,
            plugins: {
                ...plugins,
                catalog: nextCatalog
            }
        };
    }

    async resolveCatalogEntries(catalogEntries = []) {
        let inputs = Array.isArray(catalogEntries) ? catalogEntries : [];
        let resolved = [];

        for (let i = 0; i < inputs.length; i++) {
            resolved.push(await this.resolveCatalogEntry(inputs[i]));
        }

        return resolved;
    }

    async resolveCatalogEntry(entry = null) {
        let nextEntry = entry != null && typeof entry === "object"
            ? cloneValue(entry)
            : {};
        let manifestRef = normalizePluginManifestRef(nextEntry.manifestRef);
        if (manifestRef == null) {
            return nextEntry;
        }

        let manifest = await this.manifestLoader.loadManifest(manifestRef);
        let manifestPluginId = resolveManifestPluginId(manifest);
        let declaredPluginId = resolveString(nextEntry.pluginId);

        if (declaredPluginId != null && manifestPluginId != null && declaredPluginId !== manifestPluginId) {
            throw new Error(
                'Plugin manifest ref "' + manifestRef.src + '" resolved id "' + manifestPluginId
                + '" but catalog entry declares "' + declaredPluginId + '"'
            );
        }

        delete nextEntry.manifestRef;
        nextEntry.manifest = manifest;
        if (declaredPluginId == null && manifestPluginId != null) {
            nextEntry.pluginId = manifestPluginId;
        }

        return nextEntry;
    }
}
