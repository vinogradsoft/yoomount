import {normalizePluginRuntimeTarget} from "./PluginRuntimeTarget";
import {resolvePluginDefinitionInstanceId} from "./PluginDefinitionDescriptor";
import {resolvePluginInstanceId} from "./PluginInstanceIdentity";
import {
    ACTIVATE_DEFERRED_PLUGIN,
    createRuntimeJobMessage
} from "./RuntimeMessageNames";
import {normalizeProvisioningMeta} from "./PluginProvisioningMeta";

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

function resolvePresentationTitle(definition, instance, pluginId) {
    if (instance != null && typeof instance.getTitle === "function") {
        let title = resolveString(instance.getTitle());
        if (title != null) {
            return title;
        }
    }

    let manifestTitle = resolveString(definition != null
        && definition.manifest != null
        && definition.manifest.identity != null
        ? definition.manifest.identity.title
        : null);
    if (manifestTitle != null) {
        return manifestTitle;
    }

    return pluginId;
}

function resolvePresentationIcon(definition, instance) {
    if (instance != null && typeof instance.getIcon === "function") {
        let icon = resolveString(instance.getIcon());
        if (icon != null) {
            return icon;
        }
    }

    let manifestIcon = resolveString(definition != null
        && definition.manifest != null
        && definition.manifest.presentation != null
        ? definition.manifest.presentation.icon
        : null);
    if (manifestIcon != null) {
        return manifestIcon;
    }

    return null;
}

function resolveMenuIcon(assemblyEntry = null) {
    let menus = Array.isArray(assemblyEntry != null ? assemblyEntry.menus : null)
        ? assemblyEntry.menus
        : [];
    for (let i = 0; i < menus.length; i++) {
        let icon = resolveString(menus[i] != null ? menus[i].icon : null);
        if (icon != null) {
            return icon;
        }
    }

    return null;
}

function normalizeReference(ref = null) {
    return typeof ref === "string"
        ? {
            pluginId: resolveString(ref),
            instanceId: null
        }
        : normalizePluginRuntimeTarget(ref);
}

function isDeferredAssemblyEntry(assemblyEntry = null) {
    return assemblyEntry != null
        && assemblyEntry.activation != null
        && assemblyEntry.activation.eager !== true;
}

function resolveAssemblyEntryTarget(assemblyEntry = null) {
    return normalizePluginRuntimeTarget(assemblyEntry);
}

export default class PluginReferenceResolver {

    constructor(pluginDefinitionRegistry, pluginInstanceResolver, deferredPluginRuntime = null, pluginAssemblyRegistry = null) {
        this.pluginDefinitionRegistry = pluginDefinitionRegistry;
        this.pluginInstanceResolver = pluginInstanceResolver;
        this.deferredPluginRuntime = deferredPluginRuntime;
        this.pluginAssemblyRegistry = pluginAssemblyRegistry;
        this.sender = null;
    }

    setSender(sender) {
        this.sender = sender || null;
    }

    getSender() {
        return this.sender;
    }

    getDefinition(ref) {
        let target = normalizeReference(ref);
        if (target == null
            || this.pluginDefinitionRegistry == null
            || typeof this.pluginDefinitionRegistry.getDefinition !== "function") {
            return null;
        }

        return this.pluginDefinitionRegistry.getDefinition(target.instanceId != null
            ? target
            : target.pluginId);
    }

    getInstance(ref) {
        return this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolve === "function"
            ? this.pluginInstanceResolver.resolve(ref)
            : null;
    }

    getDeferredRecord(ref) {
        let target = normalizeReference(ref);
        if (target == null || this.deferredPluginRuntime == null) {
            return null;
        }

        if (target.instanceId != null && typeof this.deferredPluginRuntime.getByInstanceId === "function") {
            return this.deferredPluginRuntime.getByInstanceId(target.instanceId);
        }

        return typeof this.deferredPluginRuntime.getByPluginId === "function"
            ? this.deferredPluginRuntime.getByPluginId(target.pluginId)
            : null;
    }

    hasAmbiguousPluginOnlyReference(target) {
        if (target == null || target.pluginId == null || target.instanceId != null) {
            return false;
        }

        if (this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolveAllByPluginId === "function") {
            let instances = this.pluginInstanceResolver.resolveAllByPluginId(target.pluginId);
            if (instances.length > 1) {
                return true;
            }
        }

        if (this.pluginDefinitionRegistry != null && typeof this.pluginDefinitionRegistry.getDefinitionsByPluginId === "function") {
            let definitions = this.pluginDefinitionRegistry.getDefinitionsByPluginId(target.pluginId);
            if (definitions.length > 1) {
                return true;
            }
        }

        if (this.deferredPluginRuntime != null && typeof this.deferredPluginRuntime.listByPluginId === "function") {
            let records = this.deferredPluginRuntime.listByPluginId(target.pluginId);
            if (records.length > 1) {
                return true;
            }
        }

        if (this.pluginAssemblyRegistry != null && typeof this.pluginAssemblyRegistry.getEntriesByPluginId === "function") {
            let entries = this.pluginAssemblyRegistry.getEntriesByPluginId(target.pluginId);
            if (entries.length > 1) {
                return true;
            }
        }

        return false;
    }

    getAssemblyEntry(ref) {
        return this.pluginAssemblyRegistry != null && typeof this.pluginAssemblyRegistry.getEntry === "function"
            ? this.pluginAssemblyRegistry.getEntry(ref)
            : null;
    }

    describe(ref) {
        let target = normalizeReference(ref);
        if (target == null) {
            return null;
        }

        if (this.hasAmbiguousPluginOnlyReference(target)) {
            return null;
        }

        let instance = this.getInstance(target);
        let initialDefinition = this.getDefinition(target);
        let initialAssembly = this.getAssemblyEntry(target);
        let initialAssemblyTarget = resolveAssemblyEntryTarget(initialAssembly);
        let resolvedPluginId = target.pluginId != null
            ? target.pluginId
            : this.resolvePluginId(instance)
                || (initialDefinition != null ? initialDefinition.pluginId : null)
                || (initialAssemblyTarget != null ? initialAssemblyTarget.pluginId : null);
        if (resolvedPluginId == null) {
            return null;
        }

        let resolvedInstanceId = target.instanceId
            || resolvePluginInstanceId(instance)
            || resolvePluginDefinitionInstanceId(initialDefinition)
            || (initialAssemblyTarget != null ? initialAssemblyTarget.instanceId : null);
        let resolvedTarget = {
            pluginId: resolvedPluginId,
            instanceId: resolvedInstanceId
        };
        let definition = initialDefinition != null ? initialDefinition : this.getDefinition(resolvedTarget);
        let assembly = initialAssembly != null ? initialAssembly : this.getAssemblyEntry(resolvedTarget);
        let assemblyTarget = resolveAssemblyEntryTarget(assembly);
        if (resolvedInstanceId == null && assemblyTarget != null && assemblyTarget.instanceId != null) {
            resolvedInstanceId = assemblyTarget.instanceId;
            resolvedTarget.instanceId = resolvedInstanceId;
            if (definition == null) {
                definition = this.getDefinition(resolvedTarget);
            }
        }
        let deferredRecord = this.getDeferredRecord(resolvedTarget);
        let deferred = deferredRecord != null || (definition != null
            && definition.runtime != null
            && definition.runtime.lazyLoad === true)
            || (definition == null && isDeferredAssemblyEntry(assembly));
        let ready = instance != null && typeof instance.isReady === "function"
            ? instance.isReady() === true
            : instance != null;

        return {
            pluginId: resolvedPluginId,
            instanceId: resolvedInstanceId,
            definition: definition != null ? cloneValue(definition) : null,
            assembly: assembly != null ? cloneValue(assembly) : null,
            instance: instance || null,
            deferred: deferred,
            ready: ready,
            pluginType: resolveString(instance != null && typeof instance.getType === "function"
                ? instance.getType()
                : definition != null
                    ? definition.pluginType
                    : null),
            presentation: {
                title: resolvePresentationTitle(definition, instance, resolvedPluginId),
                icon: resolvePresentationIcon(definition, instance)
                    || resolveMenuIcon(assembly)
            }
        };
    }

    resolve(ref, {activateDeferred = false} = {}) {
        let description = this.describe(ref);
        if (description == null) {
            return null;
        }

        if (description.instance != null) {
            return description.instance;
        }

        if (activateDeferred === true) {
            this.requestActivation(ref);
        }

        return null;
    }

    requestActivation(ref) {
        let target = normalizeReference(ref);
        if (target == null) {
            return false;
        }

        let definition = this.getDefinition(target);
        let assembly = this.getAssemblyEntry(target);
        let assemblyTarget = resolveAssemblyEntryTarget(assembly);
        let resolvedPluginId = target != null && target.pluginId != null
            ? target.pluginId
            : definition != null
                ? definition.pluginId
                : assemblyTarget != null
                    ? assemblyTarget.pluginId
                    : null;
        if (resolvedPluginId == null) {
            return false;
        }

        let canActivateDefinition = definition != null
            && definition.runtime != null
            && definition.runtime.lazyLoad === true;
        if (canActivateDefinition !== true && !isDeferredAssemblyEntry(assembly)) {
            return false;
        }

        let sender = this.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return false;
        }

        let instanceId = target.instanceId
            || resolvePluginDefinitionInstanceId(definition)
            || (assemblyTarget != null ? assemblyTarget.instanceId : null);
        let meta = normalizeProvisioningMeta({
            target: {
                pluginId: resolvedPluginId,
                instanceId: instanceId
            }
        });

        sender.sendMessage(createRuntimeJobMessage(ACTIVATE_DEFERRED_PLUGIN, meta, {
            priority: 1
        }));

        return true;
    }

    getPresentation(ref, {activateDeferred = false} = {}) {
        let description = this.describe(ref);
        if (description == null) {
            return null;
        }

        if (activateDeferred === true && description.instance == null && description.deferred === true) {
            this.requestActivation(ref);
        }

        return {
            pluginId: description.pluginId,
            instanceId: description.instanceId,
            title: description.presentation.title,
            icon: description.presentation.icon,
            pluginType: description.pluginType,
            deferred: description.deferred,
            ready: description.ready,
            instanceAvailable: description.instance != null
        };
    }

    resolvePluginId(plugin) {
        return this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolvePluginId === "function"
            ? this.pluginInstanceResolver.resolvePluginId(plugin)
            : null;
    }
}
