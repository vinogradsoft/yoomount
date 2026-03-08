import {
    SET_PLUGIN_ACCEPTING_MESSAGES,
    SET_PLUGIN_SUBSCRIPTIONS_ENABLED
} from "./PluginRuntimeMessageNames";

export default class PluginRuntimeCoordinator {

    constructor(pluginStorage, busRouter) {
        this.pluginStorage = pluginStorage;
        this.busRouter = busRouter;
        this.sender = null;
    }

    getName() {
        return "PluginRuntimeCoordinator";
    }

    setSender(sender) {
        this.sender = sender;
    }

    getAcceptMessageMap() {
        return {
            [SET_PLUGIN_ACCEPTING_MESSAGES]: this.updateAcceptPolicy,
            [SET_PLUGIN_SUBSCRIPTIONS_ENABLED]: this.updateSubscriptionPolicy
        };
    }

    getSubscribeMessageMap() {
        return {
            SESSION_END: this.syncSessionPlugins
        };
    }

    updateAcceptPolicy(event) {
        let plugin = this.resolvePlugin(event.meta != null ? event.meta.name : null);
        if (plugin == null) {
            return;
        }
        this.applyAcceptPolicy(plugin, event.meta.state === true);
    }

    updateSubscriptionPolicy(event) {
        let plugin = this.resolvePlugin(event.meta != null ? event.meta.name : null);
        if (plugin == null) {
            return;
        }

        if (event.meta.state === true) {
            this.subscribeDeclaredMessages(plugin);
            return;
        }

        this.unsubscribeDeclaredMessages(plugin);
    }

    syncSessionPlugins(event) {
        let meta = event != null ? event.meta : null;
        let history = Array.isArray(meta != null ? meta.history : null)
            ? meta.history
            : [];

        for (let i = 0; i < history.length; i++) {
            let item = history[i];
            let plugin = this.resolvePlugin(item != null ? item.name : null);
            if (plugin == null || typeof plugin.getType !== "function") {
                continue;
            }

            let type = plugin.getType();
            if (type === "hidden") {
                this.subscribeDeclaredMessages(plugin);
                continue;
            }

            if (type === "visible") {
                this.applyAcceptPolicy(plugin, false);
            }
        }
    }

    subscribeDeclaredMessages(plugin) {
        let messageNames = this.resolveSubscriptionMessageNames(plugin);
        for (let i = 0; i < messageNames.length; i++) {
            this.busRouter.subscribeMessage(plugin, messageNames[i]);
        }
    }

    unsubscribeDeclaredMessages(plugin) {
        let messageNames = this.resolveSubscriptionMessageNames(plugin);
        for (let i = 0; i < messageNames.length; i++) {
            this.busRouter.unsubscribeMessage(plugin, messageNames[i]);
        }
    }

    applyAcceptPolicy(plugin, accepting) {
        let messageNames = this.resolveAcceptedMessageNames(plugin);
        if (messageNames.length === 0 || this.sender == null) {
            return;
        }

        this.sender.sendMessage({
            head: "remote",
            body: {
                cmd: accepting ? "removeFilter" : "addFilter",
                params: {
                    name: messageNames
                }
            }
        });
    }

    resolvePlugin(name) {
        if (typeof name !== "string" || name.length < 1) {
            return null;
        }
        return this.pluginStorage.getPluginByName(name);
    }

    resolveAcceptedMessageNames(plugin) {
        let acceptMap = plugin != null && typeof plugin.getAcceptMessageMap === "function"
            ? plugin.getAcceptMessageMap()
            : null;
        return acceptMap != null ? Object.getOwnPropertyNames(acceptMap) : [];
    }

    resolveSubscriptionMessageNames(plugin) {
        let subscribeMap = plugin != null && typeof plugin.getSubscribeMessageMap === "function"
            ? plugin.getSubscribeMessageMap()
            : null;

        if (Array.isArray(subscribeMap)) {
            return subscribeMap;
        }

        if (subscribeMap == null || typeof subscribeMap !== "object") {
            return [];
        }

        return Object.getOwnPropertyNames(subscribeMap);
    }
}
