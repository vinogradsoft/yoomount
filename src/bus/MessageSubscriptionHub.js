export default class MessageSubscriptionHub {

    constructor() {
        this.subscribersByMessageName = new Map();
    }

    subscribe(plugin, messageName) {
        let subscribers = this.subscribersByMessageName.get(messageName);
        if (subscribers == null) {
            subscribers = [];
            this.subscribersByMessageName.set(messageName, subscribers);
        }
        if (subscribers.indexOf(plugin) === -1) {
            subscribers.push(plugin);
        }
    }

    unsubscribe(plugin, messageName) {
        this.removeSubscriberFromMessage(plugin, messageName);
    }

    clear() {
        this.subscribersByMessageName.clear();
    }

    accept(message) {
        let subscribers = this.subscribersByMessageName.get(message.name);
        if (!Array.isArray(subscribers) || subscribers.length === 0) {
            return;
        }

        for (let i = 0; i < subscribers.length; i++) {
            let plugin = subscribers[i];
            let subscribeMap = typeof plugin.getSubscribeMessageMap === "function"
                ? plugin.getSubscribeMessageMap()
                : null;

            if (Array.isArray(subscribeMap)) {
                if (typeof plugin.accept === "function") {
                    plugin.accept(message);
                }
                continue;
            }

            let handler = subscribeMap != null ? subscribeMap[message.name] : null;
            if (typeof handler === "function") {
                handler.call(plugin, message);
            }
        }
    }

    removeSubscriberFromMessage(plugin, messageName) {
        let subscribers = this.subscribersByMessageName.get(messageName);
        if (!Array.isArray(subscribers) || subscribers.length === 0) {
            return;
        }

        let idx = subscribers.indexOf(plugin);
        if (idx !== -1) {
            subscribers.splice(idx, 1);
        }

        if (subscribers.length === 0) {
            this.subscribersByMessageName.delete(messageName);
        }
    }
}
