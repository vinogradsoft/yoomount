import {normalizePluginRuntimeTarget} from "./PluginRuntimeTarget";
import {
    ACTIVATE_DEFERRED_PLUGIN,
    createRuntimeJobMessage
} from "./RuntimeMessageNames";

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

    getDefinition(pluginId) {
        return this.pluginDefinitionRegistry != null && typeof this.pluginDefinitionRegistry.getDefinition === "function"
            ? this.pluginDefinitionRegistry.getDefinition(pluginId)
            : null;
    }

    getInstance(ref) {
        return this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolve === "function"
            ? this.pluginInstanceResolver.resolve(ref)
            : null;
    }

    getDeferredRecord(pluginId) {
        return this.deferredPluginRuntime != null && typeof this.deferredPluginRuntime.getByPluginId === "function"
            ? this.deferredPluginRuntime.getByPluginId(pluginId)
            : null;
    }

    getAssemblyEntry(pluginId) {
        return this.pluginAssemblyRegistry != null && typeof this.pluginAssemblyRegistry.getEntry === "function"
            ? this.pluginAssemblyRegistry.getEntry(pluginId)
            : null;
    }

    describe(ref) {
        let target = typeof ref === "string"
            ? {
                pluginId: resolveString(ref),
                instanceId: null
            }
            : normalizePluginRuntimeTarget(ref);
        if (target == null) {
            return null;
        }

        let instance = this.getInstance(target);
        let resolvedPluginId = target.pluginId != null
            ? target.pluginId
            : this.resolvePluginId(instance);
        if (resolvedPluginId == null) {
            return null;
        }

        let definition = this.getDefinition(resolvedPluginId);
        let assembly = this.getAssemblyEntry(resolvedPluginId);
        let deferredRecord = this.getDeferredRecord(resolvedPluginId);
        let deferred = deferredRecord != null || (definition != null
            && definition.runtime != null
            && definition.runtime.lazyLoad === true);
        let ready = instance != null && typeof instance.isReady === "function"
            ? instance.isReady() === true
            : instance != null;

        return {
            pluginId: resolvedPluginId,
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
        let target = typeof ref === "string"
            ? {
                pluginId: resolveString(ref),
                instanceId: null
            }
            : normalizePluginRuntimeTarget(ref);
        let resolvedPluginId = target != null ? target.pluginId : null;
        if (resolvedPluginId == null) {
            return false;
        }

        let definition = this.getDefinition(resolvedPluginId);
        if (definition == null || definition.runtime == null || definition.runtime.lazyLoad !== true) {
            return false;
        }

        let sender = this.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return false;
        }

        sender.sendMessage(createRuntimeJobMessage(ACTIVATE_DEFERRED_PLUGIN, {
            pluginId: resolvedPluginId
        }, {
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
