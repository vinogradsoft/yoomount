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

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

export function normalizePluginManifestRef(input = null) {
    if (typeof input === "string") {
        let src = resolveString(input);
        return src != null
            ? {
                src: src,
                exportName: "default"
            }
            : null;
    }

    if (!isPlainObject(input)) {
        return null;
    }

    let src = resolveString(input.src);
    if (src == null) {
        return null;
    }

    return {
        src: src,
        exportName: resolveString(input.exportName) || "default"
    };
}

export function resolvePluginManifestImportUrl(src = null) {
    let normalized = resolveString(src);
    if (normalized == null) {
        return null;
    }

    if (typeof document !== "undefined" && typeof document.baseURI === "string" && document.baseURI.length > 0) {
        return new URL(normalized, document.baseURI).toString();
    }

    return normalized;
}

async function defaultLoadModule(ref) {
    let importUrl = resolvePluginManifestImportUrl(ref != null ? ref.src : null);
    if (importUrl == null) {
        throw new Error("Plugin manifest ref requires src");
    }

    return import(/* webpackIgnore: true */ /* @vite-ignore */ importUrl);
}

export default class PluginManifestModuleLoader {

    constructor({
        loadModule = null
    } = {}) {
        this.loadModule = typeof loadModule === "function"
            ? loadModule
            : defaultLoadModule;
        this.cache = new Map();
    }

    async loadManifest(ref) {
        let normalizedRef = normalizePluginManifestRef(ref);
        if (normalizedRef == null) {
            throw new Error("Plugin manifest ref is not valid");
        }

        let cacheKey = normalizedRef.src + "#" + normalizedRef.exportName;
        if (this.cache.has(cacheKey)) {
            return cloneValue(this.cache.get(cacheKey));
        }

        let loadedModule = await this.loadModule(normalizedRef);
        let exportName = normalizedRef.exportName;
        let manifest = exportName === "default"
            ? loadedModule != null ? loadedModule.default : null
            : loadedModule != null ? loadedModule[exportName] : null;

        if (!isPlainObject(manifest)) {
            throw new Error("Plugin manifest module \"" + normalizedRef.src + "\" does not export a plain manifest object");
        }

        let storedManifest = cloneValue(manifest);
        this.cache.set(cacheKey, storedManifest);
        return cloneValue(storedManifest);
    }
}
