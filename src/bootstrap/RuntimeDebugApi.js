import {diagnosePluginAssemblyConfig} from "./PluginAssemblyConfig";

function resolveRuntime(getRuntime = null) {
    if (typeof getRuntime !== "function") {
        return null;
    }

    let runtime = getRuntime();
    return runtime != null && typeof runtime === "object" ? runtime : null;
}

function resolveRuntimeBus(getRuntime = null) {
    let runtime = resolveRuntime(getRuntime);
    return runtime != null && runtime.bus != null ? runtime.bus : null;
}

function requireRuntimeBus(getRuntime = null) {
    let bus = resolveRuntimeBus(getRuntime);

    if (bus == null) {
        throw new Error("Runtime debug API requires an active runtime bus");
    }

    return bus;
}

function resolvePluginReferenceResolver(getRuntime = null) {
    let bus = resolveRuntimeBus(getRuntime);
    return bus != null && typeof bus.getPluginReferenceResolver === "function"
        ? bus.getPluginReferenceResolver()
        : null;
}

export function createRuntimeDebugApi(getRuntime = null) {
    return {
        getRuntime() {
            return resolveRuntime(getRuntime);
        },
        getFrame() {
            let runtime = resolveRuntime(getRuntime);
            return runtime != null && runtime.frame != null ? runtime.frame : null;
        },
        getConfig() {
            let runtime = resolveRuntime(getRuntime);

            if (runtime != null && runtime.config != null) {
                return runtime.config;
            }

            let frame = runtime != null && runtime.frame != null ? runtime.frame : null;
            return frame != null && typeof frame.getRuntimeConfig === "function"
                ? frame.getRuntimeConfig()
                : null;
        },
        getBus() {
            return resolveRuntimeBus(getRuntime);
        },
        getDispatchErrorLog() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getDispatchErrorLog === "function"
                ? bus.getDispatchErrorLog()
                : [];
        },
        clearDispatchErrorLog() {
            let bus = resolveRuntimeBus(getRuntime);
            if (bus != null && typeof bus.clearDispatchErrorLog === "function") {
                bus.clearDispatchErrorLog();
            }
        },
        getSender() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getSender === "function"
                ? bus.getSender()
                : null;
        },
        getPluginDefinitionRegistry() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getPluginDefinitionRegistry === "function"
                ? bus.getPluginDefinitionRegistry()
                : null;
        },
        getPluginAssemblyRegistry() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getPluginAssemblyRegistry === "function"
                ? bus.getPluginAssemblyRegistry()
                : null;
        },
        getPluginInstanceRegistry() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getPluginInstanceRegistry === "function"
                ? bus.getPluginInstanceRegistry()
                : null;
        },
        getPluginInstanceResolver() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getPluginInstanceResolver === "function"
                ? bus.getPluginInstanceResolver()
                : null;
        },
        getCapabilityResolver() {
            let bus = resolveRuntimeBus(getRuntime);
            return bus != null && typeof bus.getCapabilityResolver === "function"
                ? bus.getCapabilityResolver()
                : null;
        },
        getPluginReferenceResolver() {
            return resolvePluginReferenceResolver(getRuntime);
        },
        getPluginDefinition(ref) {
            let registry = this.getPluginDefinitionRegistry();
            return registry != null && typeof registry.getDefinition === "function"
                ? registry.getDefinition(ref)
                : null;
        },
        getPluginAssembly(ref) {
            let registry = this.getPluginAssemblyRegistry();
            return registry != null && typeof registry.getEntry === "function"
                ? registry.getEntry(ref)
                : null;
        },
        getPluginAssemblyDiagnostics() {
            let config = this.getConfig();
            if (config != null && typeof config.getPluginAssemblyDiagnostics === "function") {
                return config.getPluginAssemblyDiagnostics();
            }

            return diagnosePluginAssemblyConfig(config != null && typeof config.getJsonObject === "function"
                ? config.getJsonObject().plugins
                : null);
        },
        describePluginReference(ref) {
            let resolver = this.getPluginReferenceResolver();
            return resolver != null && typeof resolver.describe === "function"
                ? resolver.describe(ref)
                : null;
        },
        sendMessage(message) {
            let sender = requireRuntimeBus(getRuntime).getSender();
            if (sender == null || typeof sender.sendMessage !== "function") {
                throw new Error("Runtime debug API requires an active sender");
            }
            sender.sendMessage(message);
        }
    };
}

export function syncRuntimeDebugApi(target = globalThis, getRuntime = null) {
    if (typeof target === "undefined" || target == null) {
        return null;
    }

    let root = target.__CH_BOOTSTRAP_DEBUG__;
    if (root == null || typeof root !== "object") {
        return null;
    }

    let runtime = resolveRuntime(getRuntime);
    if (runtime == null) {
        delete root.runtime;
        return null;
    }

    let api = createRuntimeDebugApi(getRuntime);
    root.runtime = api;
    return api;
}
