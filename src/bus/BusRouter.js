import MessageHandlerBinding from "./MessageHandlerBinding";
import MessageSubscriptionHub from "./MessageSubscriptionHub";

export default class BusRouter {

    constructor() {
        this.messageRoutes = new Map();
        this.sender = null;
    }

    setSender(sender) {
        this.sender = sender;
    }

    registerPlugin(plugin) {
        this.attachPluginSender(plugin);
        this.registerAcceptedMessages(plugin);
        this.attachPublishedMessages(plugin);
    }

    unregisterPlugin(plugin) {
        this.unregisterAcceptedMessages(plugin);
        this.detachPublishedMessages(plugin, true);
    }

    replacePlugin(currentPlugin, nextPlugin) {
        let publicationHub = this.detachPublishedMessages(currentPlugin, false);
        this.unregisterAcceptedMessages(currentPlugin);
        this.attachPluginSender(nextPlugin);
        this.registerAcceptedMessages(nextPlugin);
        this.attachPublishedMessages(nextPlugin, publicationHub);
    }

    subscribeDeclaredMessages(plugin) {
        let messageNames = this.resolveSubscriptionMessageNames(plugin);
        for (let i = 0; i < messageNames.length; i++) {
            this.subscribeMessage(plugin, messageNames[i]);
        }
    }

    subscribeMessage(plugin, messageName) {
        this.requireSubscriptionHub(messageName).subscribe(plugin, messageName);
    }

    unsubscribeMessage(plugin, messageName) {
        this.requireSubscriptionHub(messageName).unsubscribe(plugin, messageName);
    }

    dispatch(message) {
        this.assertRoute(message.name).accept(message);
    }

    assertRoute(messageName) {
        if (!this.messageRoutes.has(messageName)) {
            throw new Error('Messages with the name ' + messageName + ' is not registered!');
        }
        return this.messageRoutes.get(messageName);
    }

    attachPluginSender(plugin) {
        if (plugin != null && typeof plugin.setSender === "function") {
            plugin.setSender(this.sender);
        }
    }

    registerAcceptedMessages(plugin) {
        let acceptMap = this.resolveAcceptMessageMap(plugin);
        let handlerBinding = new MessageHandlerBinding(plugin);

        for (let messageName of Object.getOwnPropertyNames(acceptMap)) {
            this.assertRouteVacant(messageName);
            this.messageRoutes.set(messageName, handlerBinding);
        }
    }

    unregisterAcceptedMessages(plugin) {
        let acceptMap = this.resolveAcceptMessageMap(plugin);
        for (let messageName of Object.getOwnPropertyNames(acceptMap)) {
            this.messageRoutes.delete(messageName);
        }
    }

    attachPublishedMessages(plugin, publicationHub = null) {
        let messageNames = this.resolvePublishedMessageNames(plugin);
        if (messageNames.length === 0) {
            return;
        }

        let hub = publicationHub instanceof MessageSubscriptionHub
            ? publicationHub
            : new MessageSubscriptionHub();

        for (let i = 0; i < messageNames.length; i++) {
            let messageName = messageNames[i];
            this.assertRouteVacant(messageName);
            this.messageRoutes.set(messageName, hub);
        }
    }

    detachPublishedMessages(plugin, clearSubscribers) {
        let messageNames = this.resolvePublishedMessageNames(plugin);
        if (messageNames.length === 0) {
            return null;
        }

        let publicationHub = null;
        for (let i = 0; i < messageNames.length; i++) {
            let messageName = messageNames[i];
            let route = this.messageRoutes.get(messageName);
            if (publicationHub == null && route instanceof MessageSubscriptionHub) {
                publicationHub = route;
            }
            this.messageRoutes.delete(messageName);
        }

        if (clearSubscribers && publicationHub != null) {
            publicationHub.clear();
        }

        return publicationHub;
    }

    requireSubscriptionHub(messageName) {
        let route = this.assertRoute(messageName);
        if (!(route instanceof MessageSubscriptionHub)) {
            throw new Error('Message ' + messageName + ' does not support subscribers');
        }
        return route;
    }

    resolveAcceptMessageMap(plugin) {
        if (plugin == null || typeof plugin.getAcceptMessageMap !== "function") {
            return {};
        }

        let acceptMap = plugin.getAcceptMessageMap();
        return acceptMap != null && typeof acceptMap === "object"
            ? acceptMap
            : {};
    }

    resolvePublishedMessageNames(plugin) {
        if (plugin == null || typeof plugin.getSendMessageMap !== "function") {
            return [];
        }

        let messageNames = plugin.getSendMessageMap();
        return Array.isArray(messageNames) ? messageNames : [];
    }

    resolveSubscriptionMessageNames(plugin) {
        if (plugin == null || typeof plugin.getSubscribeMessageMap !== "function") {
            return [];
        }

        let subscribeMap = plugin.getSubscribeMessageMap();
        if (Array.isArray(subscribeMap)) {
            return subscribeMap;
        }
        if (subscribeMap == null || typeof subscribeMap !== "object") {
            return [];
        }
        return Object.getOwnPropertyNames(subscribeMap);
    }

    assertRouteVacant(messageName) {
        if (this.messageRoutes.has(messageName)) {
            throw new Error('Message ' + messageName + ' already registered!');
        }
    }
}
