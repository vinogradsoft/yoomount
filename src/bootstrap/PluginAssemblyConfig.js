import PluginDefinitionCatalog from "./PluginDefinitionCatalog";
import {
    createPluginDefinitionDescriptor,
    resolvePluginDefinitionInstanceId
} from "../bus/PluginDefinitionDescriptor";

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

function resolveManifestPluginId(input = null) {
    return resolveString(input != null
        && input.manifest != null
        && input.manifest.identity != null
        ? input.manifest.identity.id
        : null);
}

function resolveCatalogPluginId(input = null) {
    return resolveManifestPluginId(input) || resolveString(input != null ? input.pluginId : null);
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

function resolveAssemblyEntryTargetPluginId(entry = null) {
    let target = entry != null && typeof entry === "object" && entry.target != null && typeof entry.target === "object"
        ? entry.target
        : null;
    return resolveString(target != null ? target.pluginId : null);
}

function collectAssemblyEntryInstanceIdentityValues(entry = null) {
    if (entry == null || typeof entry !== "object") {
        return [];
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

    return [
        resolveString(entry.instanceId),
        resolveString(entry.instanceName),
        resolveString(target != null ? target.instanceId : null),
        resolveString(target != null ? target.instanceName : null),
        resolveString(runtime != null ? runtime.instanceId : null),
        resolveString(runtime != null ? runtime.instanceName : null),
        resolveString(overrideRuntime != null ? overrideRuntime.instanceId : null),
        resolveString(overrideRuntime != null ? overrideRuntime.instanceName : null)
    ].filter((value) => value != null);
}

function assertAssemblyEntryTargetPluginIdMatches(entry = null, pluginId = null) {
    let targetPluginId = resolveAssemblyEntryTargetPluginId(entry);
    if (pluginId != null && targetPluginId != null && pluginId !== targetPluginId) {
        throw new Error("Assembly entry target.pluginId must match pluginId");
    }
}

function assertAssemblyEntryInstanceIdentityMatches(entry = null) {
    let values = collectAssemblyEntryInstanceIdentityValues(entry);
    let uniqueValues = new Set(values);
    if (uniqueValues.size > 1) {
        throw new Error("Assembly entry instance identity fields must agree");
    }
}

function createAssemblyTarget(pluginId, instanceId = null) {
    return {
        pluginId: pluginId,
        instanceId: instanceId
    };
}

export function resolvePluginAssemblyEntryPluginId(entry = null) {
    if (entry == null || typeof entry !== "object") {
        return null;
    }

    let target = entry.target != null && typeof entry.target === "object"
        ? entry.target
        : null;
    return resolveString(target != null ? target.pluginId : null)
        || resolveString(entry.pluginId);
}

export function resolvePluginAssemblyEntryInstanceId(entry = null, definition = null) {
    if (entry == null || typeof entry !== "object") {
        return resolvePluginDefinitionInstanceId(definition);
    }

    let target = entry.target != null && typeof entry.target === "object"
        ? entry.target
        : null;
    return resolveString(target != null ? target.instanceId : null)
        || resolveString(target != null ? target.instanceName : null)
        || resolveString(entry.instanceId)
        || resolveString(entry.instanceName)
        || resolvePluginDefinitionInstanceId(definition);
}

export function createPluginAssemblyEntryTarget(entry = null, definition = null) {
    let pluginId = resolvePluginAssemblyEntryPluginId(entry)
        || resolveString(definition != null ? definition.pluginId : null);
    let instanceId = resolvePluginAssemblyEntryInstanceId(entry, definition);
    if (pluginId == null && instanceId == null) {
        return null;
    }

    return createAssemblyTarget(pluginId, instanceId);
}

function createAssemblyTargetKey(pluginId, instanceId = null) {
    let resolvedInstanceId = resolveString(instanceId);
    if (resolvedInstanceId != null) {
        return "instance:" + resolvedInstanceId;
    }

    let resolvedPluginId = resolveString(pluginId);
    return resolvedPluginId != null ? "plugin:" + resolvedPluginId : null;
}

function normalizeAssemblyPresentation(entry = null) {
    let presentation = entry != null && entry.presentation != null && typeof entry.presentation === "object"
        ? cloneValue(entry.presentation)
        : {};
    let placementArea = resolveString(presentation.placementArea);

    if (placementArea != null) {
        presentation.placementArea = placementArea;
    } else {
        delete presentation.placementArea;
    }

    return presentation;
}

function hasTopLevelAssemblyPlacement(entry = null) {
    return entry != null
        && typeof entry === "object"
        && Object.prototype.hasOwnProperty.call(entry, "placementArea");
}

function assertNoTopLevelAssemblyPlacement(entry = null) {
    if (hasTopLevelAssemblyPlacement(entry)) {
        throw new Error("Assembly entry placement must be declared as presentation.placementArea");
    }
}

function normalizeAssemblyEntry(entry, definitionCatalog = null) {
    assertNoTopLevelAssemblyPlacement(entry);

    let pluginId = resolveString(entry != null ? entry.pluginId : null);
    if (pluginId == null) {
        return null;
    }

    assertAssemblyEntryTargetPluginIdMatches(entry, pluginId);
    assertAssemblyEntryInstanceIdentityMatches(entry);

    let instanceId = resolveAssemblyEntryInstanceId(entry);
    let definition = definitionCatalog instanceof PluginDefinitionCatalog
        ? definitionCatalog.getDefinition(instanceId != null
            ? {
                pluginId: pluginId,
                instanceId: instanceId
            }
            : pluginId)
        : null;
    let eager = entry != null
        && entry.activation != null
        && typeof entry.activation.eager === "boolean"
        ? entry.activation.eager
        : definition != null
            ? definition.runtime.lazyLoad !== true
            : true;
    let resolvedInstanceId = instanceId || resolvePluginDefinitionInstanceId(definition);

    return {
        pluginId: pluginId,
        instanceId: resolvedInstanceId,
        target: createAssemblyTarget(pluginId, resolvedInstanceId),
        activation: {
            eager: eager
        },
        presentation: normalizeAssemblyPresentation(entry),
        menus: Array.isArray(entry != null ? entry.menus : null)
            ? cloneValue(entry.menus)
            : [],
        overrides: entry != null && entry.overrides != null && typeof entry.overrides === "object"
            ? cloneValue(entry.overrides)
            : {}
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

function createDiagnosticIssue(code, message, extra = {}) {
    return {
        code: code,
        severity: "error",
        message: message,
        ...extra
    };
}

function countIssuesBySeverity(issues = [], severity) {
    return issues.filter((issue) => issue.severity === severity).length;
}

function assertPluginAssemblyConfigShape(pluginsConfig = null) {
    if (pluginsConfig == null || pluginsConfig instanceof PluginDefinitionCatalog) {
        return;
    }

    if (Array.isArray(pluginsConfig)) {
        throw new Error("Plugin config must be an object with catalog and assembly; array shorthand is not supported");
    }

    if (typeof pluginsConfig !== "object") {
        throw new Error("Plugin config must be an object with catalog and assembly");
    }

    if (pluginsConfig.catalog != null
        && !(Array.isArray(pluginsConfig.catalog) || pluginsConfig.catalog instanceof PluginDefinitionCatalog)) {
        throw new Error("plugins.catalog must be an array");
    }

    if (pluginsConfig.assembly != null && !Array.isArray(pluginsConfig.assembly)) {
        throw new Error("plugins.assembly must be an array");
    }
}

function appendRawCatalogDiagnostics(issues, catalogInputs = []) {
    let seen = new Map();
    for (let i = 0; i < catalogInputs.length; i++) {
        let input = catalogInputs[i];
        let declaredPluginId = resolveString(input != null ? input.pluginId : null);
        let manifestPluginId = resolveManifestPluginId(input);
        let pluginId = resolveCatalogPluginId(input);
        let descriptor = createPluginDefinitionDescriptor(input);
        let instanceId = resolvePluginDefinitionInstanceId(descriptor) || resolvePluginDefinitionInstanceId(input);
        let targetKey = createAssemblyTargetKey(pluginId, instanceId);

        if (declaredPluginId != null && manifestPluginId != null && declaredPluginId !== manifestPluginId) {
            issues.push(createDiagnosticIssue(
                "manifest-plugin-id-mismatch",
                'Catalog entry declares pluginId "' + declaredPluginId + '" but manifest identity id is "' + manifestPluginId + '"',
                {
                    pluginId: declaredPluginId,
                    manifestPluginId: manifestPluginId,
                    definitionIndex: i
                }
            ));
        }

        if (pluginId == null) {
            issues.push(createDiagnosticIssue(
                "missing-catalog-plugin-id",
                "Catalog entry must declare pluginId or manifest.identity.id",
                {
                    definitionIndex: i
                }
            ));
            continue;
        }

        if (targetKey != null && seen.has(targetKey)) {
            issues.push(createDiagnosticIssue(
                "duplicate-catalog-target",
                'Catalog contains duplicate definition target "' + targetKey + '"',
                {
                    pluginId: pluginId,
                    instanceId: instanceId,
                    target: createAssemblyTarget(pluginId, instanceId),
                    definitionIndex: i,
                    firstDefinitionIndex: seen.get(targetKey)
                }
            ));
            continue;
        }

        if (targetKey != null) {
            seen.set(targetKey, i);
        }
    }
}

function appendRawAssemblyDiagnostics(issues, assemblyInputs = []) {
    for (let i = 0; i < assemblyInputs.length; i++) {
        if (resolveString(assemblyInputs[i] != null ? assemblyInputs[i].pluginId : null) == null) {
            issues.push(createDiagnosticIssue(
                "missing-assembly-plugin-id",
                "Assembly entry must declare pluginId",
                {
                    entryIndex: i
                }
            ));
        }
    }
}

function applyAssemblyInstanceIdentity(definition, assemblyEntry = null) {
    let instanceId = resolvePluginAssemblyEntryInstanceId(assemblyEntry, definition);
    if (instanceId == null) {
        return definition;
    }

    if (definition.runtime == null || typeof definition.runtime !== "object") {
        definition.runtime = {};
    }
    if (definition.registerMeta == null || typeof definition.registerMeta !== "object") {
        definition.registerMeta = {};
    }

    if (typeof definition.runtime.instanceId !== "string"
        && typeof definition.runtime.instanceName !== "string") {
        definition.runtime.instanceName = instanceId;
    }
    definition.registerMeta.instanceId = instanceId;
    return definition;
}

export function createEffectivePluginAssemblyDefinition(definition = null, assemblyEntry = null) {
    if (definition == null) {
        return null;
    }

    let resolvedDefinition = cloneValue(definition);
    let eager = assemblyEntry != null
        && assemblyEntry.activation != null
        && assemblyEntry.activation.eager === true;

    if (resolvedDefinition.runtime == null || typeof resolvedDefinition.runtime !== "object") {
        resolvedDefinition.runtime = {};
    }

    if (eager) {
        resolvedDefinition.runtime.lazyLoad = false;
        resolvedDefinition.runtime.deferredEndpointAllowed = false;
    }

    let overrides = assemblyEntry != null && assemblyEntry.overrides != null && typeof assemblyEntry.overrides === "object"
        ? assemblyEntry.overrides
        : null;

    if (overrides != null) {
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
    }

    applyAssemblyInstanceIdentity(resolvedDefinition, assemblyEntry);
    return createPluginDefinitionDescriptor(resolvedDefinition) || resolvedDefinition;
}

function resolveRegisterSelfSrc(definition = null) {
    return resolveString(definition != null
        && definition.registerMeta != null
        && definition.registerMeta.self != null
        ? definition.registerMeta.self.src
        : null);
}

function appendNormalizedAssemblyDiagnostics(issues, normalized = {}) {
    let catalog = normalized.catalog instanceof PluginDefinitionCatalog
        ? normalized.catalog
        : new PluginDefinitionCatalog();
    let assembly = Array.isArray(normalized.assembly) ? normalized.assembly : [];
    let seenTargets = new Map();

    for (let i = 0; i < assembly.length; i++) {
        let entry = assembly[i];
        let target = createPluginAssemblyEntryTarget(entry);
        let pluginId = target != null ? target.pluginId : null;
        let instanceId = target != null ? target.instanceId : null;
        let targetKey = createAssemblyTargetKey(pluginId, instanceId);
        if (targetKey != null && seenTargets.has(targetKey)) {
            issues.push(createDiagnosticIssue(
                "duplicate-assembly-target",
                'Assembly contains duplicate target "' + targetKey + '"',
                {
                    pluginId: pluginId,
                    instanceId: instanceId,
                    target: cloneValue(target),
                    entryIndex: i,
                    firstEntryIndex: seenTargets.get(targetKey)
                }
            ));
        } else if (targetKey != null) {
            seenTargets.set(targetKey, i);
        }

        let definitionRef = instanceId != null
            ? {
                pluginId: pluginId,
                instanceId: instanceId
            }
            : pluginId;
        let definition = catalog.getDefinition(definitionRef);
        if (definition == null) {
            let definitionsByPluginId = typeof catalog.getDefinitionsByPluginId === "function"
                ? catalog.getDefinitionsByPluginId(pluginId)
                : [];
            if (instanceId == null && definitionsByPluginId.length > 1) {
                issues.push(createDiagnosticIssue(
                    "ambiguous-catalog-definition",
                    'Assembly entry references pluginId "' + pluginId + '" but catalog has multiple matching definitions; use instanceId',
                    {
                        pluginId: pluginId,
                        instanceId: instanceId,
                        target: cloneValue(target),
                        entryIndex: i
                    }
                ));
                continue;
            }

            issues.push(createDiagnosticIssue(
                "missing-catalog-definition",
                'Assembly entry references pluginId "' + pluginId + '" but catalog has no matching definition',
                {
                    pluginId: pluginId,
                    instanceId: instanceId,
                    target: cloneValue(target),
                    entryIndex: i
                }
            ));
            continue;
        }

        let effectiveDefinition = createEffectivePluginAssemblyDefinition(definition, entry);
        if (effectiveDefinition != null
            && effectiveDefinition.runtime != null
            && effectiveDefinition.runtime.lazyLoad === true
            && resolveRegisterSelfSrc(effectiveDefinition) == null) {
            issues.push(createDiagnosticIssue(
                "missing-lazy-self-src",
                'Lazy assembly target "' + targetKey + '" requires self.src or overrides.self.src',
                {
                    pluginId: pluginId,
                    instanceId: instanceId,
                    target: cloneValue(target),
                    entryIndex: i
                }
            ));
        }
    }
}

export function diagnosePluginAssemblyConfig(pluginsConfig = null) {
    let issues = [];
    let catalogInputs = resolveCatalogInputs(pluginsConfig);
    let assemblyInputs = resolveAssemblyInputs(pluginsConfig);

    appendRawCatalogDiagnostics(issues, catalogInputs);
    appendRawAssemblyDiagnostics(issues, assemblyInputs);

    let normalized = null;
    try {
        normalized = normalizePluginAssemblyConfig(pluginsConfig);
        appendNormalizedAssemblyDiagnostics(issues, normalized);
    } catch (error) {
        issues.push(createDiagnosticIssue(
            "assembly-normalization-failed",
            error != null && typeof error.message === "string"
                ? error.message
                : String(error),
            {
                errorName: error != null && typeof error.name === "string" ? error.name : null
            }
        ));
    }

    return {
        healthy: issues.length === 0,
        summary: {
            catalogDefinitions: normalized != null && normalized.catalog instanceof PluginDefinitionCatalog
                ? normalized.catalog.getDefinitions().length
                : catalogInputs.length,
            assemblyEntries: normalized != null && Array.isArray(normalized.assembly)
                ? normalized.assembly.length
                : assemblyInputs.length,
            issues: issues.length,
            errors: countIssuesBySeverity(issues, "error"),
            warnings: countIssuesBySeverity(issues, "warning")
        },
        issues: issues
    };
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
                presentation: {},
                menus: [],
                overrides: {}
            }))
        };
    }

    assertPluginAssemblyConfigShape(pluginsConfig);

    let catalog = new PluginDefinitionCatalog(resolveCatalogInputs(pluginsConfig));
    let assemblyInputs = resolveAssemblyInputs(pluginsConfig);
    let assembly = assemblyInputs.length > 0
        ? assemblyInputs
            .map((entry) => normalizeAssemblyEntry(entry, catalog))
            .filter(Boolean)
        : catalog.getDefinitions().map((definition) => normalizeAssemblyEntry({
            pluginId: definition.pluginId,
            instanceId: resolvePluginDefinitionInstanceId(definition)
        }, catalog));

    return {
        catalog: catalog,
        assembly: assembly
    };
}
