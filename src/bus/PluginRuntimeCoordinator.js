import {
    SET_PLUGIN_ACCEPTING_MESSAGES,
    SET_PLUGIN_SUBSCRIPTIONS_ENABLED
} from "./PluginRuntimeMessageNames";
import {
    assertPluginRuntimeTargetUsesTarget,
    createPluginRuntimeTarget,
    createPluginRuntimeTargetKey,
    normalizePluginRuntimeTarget
} from "./PluginRuntimeTarget";
import {
    SESSION_END,
    resolveRuntimeMessageDescriptor
} from "./RuntimeMessageNames";

function createAmbiguousTargetError(target, matches = []) {
    let name = target != null && target.pluginId != null
        ? target.pluginId
        : target != null && target.instanceId != null
            ? target.instanceId
            : "unknown";
    let error = new Error('Runtime target "' + name + '" is ambiguous; provide instanceId');
    error.code = "RUNTIME_TARGET_AMBIGUOUS";
    error.matches = matches.map((plugin) => createPluginRuntimeTarget(plugin)).filter(Boolean);
    return error;
}

function resolveEventRuntimeTarget(event = null) {
    let meta = event != null && event.meta != null && typeof event.meta === "object"
        ? event.meta
        : null;
    if (meta == null) {
        return null;
    }

    assertPluginRuntimeTargetUsesTarget(meta, "Runtime control target identity must be declared in meta.target");
    if (meta.target == null) {
        return null;
    }
    return normalizePluginRuntimeTarget(meta);
}

function resolveSessionHistoryRuntimeTarget(item = null) {
    if (item == null || typeof item !== "object") {
        return null;
    }

    assertPluginRuntimeTargetUsesTarget(item, "Session history target identity must be declared in target");
    return item.target != null ? item.target : null;
}

export default class PluginRuntimeCoordinator {

    constructor(pluginInstanceResolver, busRouter) {
        this.pluginInstanceResolver = pluginInstanceResolver;
        this.busRouter = busRouter;
        this.acceptPolicy = new Map();
        this.subscriptionPolicy = new Map();
    }

    getName() {
        return "PluginRuntimeCoordinator";
    }

    getTransportMessageDescriptors() {
        return {
            accept: {
                [SET_PLUGIN_ACCEPTING_MESSAGES]: resolveRuntimeMessageDescriptor(SET_PLUGIN_ACCEPTING_MESSAGES),
                [SET_PLUGIN_SUBSCRIPTIONS_ENABLED]: resolveRuntimeMessageDescriptor(SET_PLUGIN_SUBSCRIPTIONS_ENABLED)
            },
            publish: {},
            subscribe: {
                [SESSION_END]: resolveRuntimeMessageDescriptor(SESSION_END)
            }
        };
    }

    getTransportHandlers() {
        return {
            accept: {
                [SET_PLUGIN_ACCEPTING_MESSAGES]: this.updateAcceptPolicy,
                [SET_PLUGIN_SUBSCRIPTIONS_ENABLED]: this.updateSubscriptionPolicy
            },
            subscribe: {
                [SESSION_END]: this.syncSessionPlugins
            }
        };
    }

    updateAcceptPolicy(event) {
        let target = resolveEventRuntimeTarget(event);
        let plugin = this.resolvePlugin(target);
        if (plugin == null) {
            return;
        }

        this.setAcceptPolicy(plugin, event != null && event.meta != null && event.meta.state === true);
    }

    updateSubscriptionPolicy(event) {
        let target = resolveEventRuntimeTarget(event);
        let plugin = this.resolvePlugin(target);
        if (plugin == null) {
            return;
        }

        if (event.meta.state === true) {
            this.setSubscriptionPolicy(plugin, true);
            this.subscribeDeclaredMessages(plugin);
            return;
        }

        this.setSubscriptionPolicy(plugin, false);
        this.unsubscribeDeclaredMessages(plugin);
    }

    syncSessionPlugins(event) {
        let meta = event != null ? event.meta : null;
        let history = Array.isArray(meta != null ? meta.history : null)
            ? meta.history
            : [];

        for (let i = 0; i < history.length; i++) {
            let item = history[i];
            let plugins = this.resolvePlugins(resolveSessionHistoryRuntimeTarget(item));
            for (let j = 0; j < plugins.length; j++) {
                let plugin = plugins[j];
                if (plugin == null || typeof plugin.getType !== "function") {
                    continue;
                }

                let type = plugin.getType();
                if (type === "hidden") {
                    this.setSubscriptionPolicy(plugin, true);
                    this.subscribeDeclaredMessages(plugin);
                    continue;
                }

                if (type === "visible") {
                    this.setAcceptPolicy(plugin, false);
                }
            }
        }
    }

    subscribeDeclaredMessages(plugin) {
        let routes = this.resolveSubscriptionRoutes(plugin);
        for (let i = 0; i < routes.length; i++) {
            this.busRouter.subscribeMessage(plugin, routes[i].name, routes[i]);
        }
    }

    unsubscribeDeclaredMessages(plugin) {
        let routes = this.resolveSubscriptionRoutes(plugin);
        for (let i = 0; i < routes.length; i++) {
            this.busRouter.unsubscribeMessage(plugin, routes[i].name, routes[i]);
        }
    }

    setAcceptPolicy(plugin, accepting) {
        let key = this.resolvePluginKey(plugin);
        if (key == null) {
            return false;
        }

        this.acceptPolicy.set(key, accepting === true);
        return true;
    }

    setSubscriptionPolicy(plugin, enabled) {
        let key = this.resolvePluginKey(plugin);
        if (key == null) {
            return false;
        }

        this.subscriptionPolicy.set(key, enabled === true);
        return true;
    }

    isAcceptingMessages(plugin) {
        let key = this.resolvePluginKey(plugin);
        if (key == null) {
            return true;
        }

        if (this.acceptPolicy.has(key)) {
            return this.acceptPolicy.get(key) === true;
        }

        return true;
    }

    canDispatchAcceptedMessage(plugin) {
        return this.isAcceptingMessages(plugin);
    }

    areSubscriptionsEnabled(plugin) {
        let key = this.resolvePluginKey(plugin);
        if (key == null) {
            return null;
        }

        if (this.subscriptionPolicy.has(key)) {
            return this.subscriptionPolicy.get(key) === true;
        }

        return null;
    }

    resolvePlugin(target) {
        let normalized = normalizePluginRuntimeTarget(target);
        if (normalized == null) {
            return null;
        }

        let matches = this.resolvePlugins(normalized);
        if (matches.length > 1) {
            throw createAmbiguousTargetError(normalized, matches);
        }

        return matches.length === 1 ? matches[0] : null;
    }

    resolvePlugins(target) {
        let normalized = normalizePluginRuntimeTarget(target);
        if (normalized == null
            || this.pluginInstanceResolver == null
            || typeof this.pluginInstanceResolver.resolve !== "function") {
            return [];
        }

        if (normalized.instanceId != null) {
            let plugin = this.pluginInstanceResolver.resolve(normalized);
            return plugin != null ? [plugin] : [];
        }

        if (normalized.pluginId != null
            && typeof this.pluginInstanceResolver.resolveAllByPluginId === "function") {
            return this.pluginInstanceResolver.resolveAllByPluginId(normalized.pluginId);
        }

        let plugin = this.pluginInstanceResolver.resolve(normalized);
        return plugin != null ? [plugin] : [];
    }

    resolvePluginKey(plugin) {
        return createPluginRuntimeTargetKey(createPluginRuntimeTarget(plugin));
    }

    resolveSubscriptionRoutes(plugin) {
        if (this.busRouter != null && typeof this.busRouter.resolveSubscribedRouteDescriptors === "function") {
            return this.busRouter.resolveSubscribedRouteDescriptors(plugin);
        }

        let transport = plugin != null && typeof plugin.getTransportMessageDescriptors === "function"
            ? plugin.getTransportMessageDescriptors()
            : null;
        let subscribeMap = transport != null && typeof transport === "object"
            ? transport.subscribe
            : null;
        if (subscribeMap == null || typeof subscribeMap !== "object") {
            return [];
        }

        return Object.getOwnPropertyNames(subscribeMap).map((name) => this.busRouter.createRouteDescriptor(name, subscribeMap[name]));
    }
}
