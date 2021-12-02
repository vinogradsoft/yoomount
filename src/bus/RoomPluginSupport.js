

export default class RoomPluginSupport {

    constructor() {
        this.subscriberPlugins = new Map();
    }

    addSubscriber(subscriber, messageName) {
        let data = this.subscriberPlugins.get(messageName);

        if (typeof data === "undefined") {
            data = [];
            data.push(subscriber);
            this.subscriberPlugins.set(messageName, data);
            return;
        }
        data.push(subscriber);
    }

    removeSubscriber(subscriber) {
        this.subscriberPlugins.forEach(function (value, key, map) {
            let idx = value.indexOf(subscriber);
            if (idx !== -1) {
                value.splice(idx, 1);
            }
        });
    }

    clearSubscribers() {
        this.subscriberPlugins = new Map();
    }

    accept(message) {
        let name = message.name;
        let plugins = this.subscriberPlugins.get(name);

        if (typeof plugins !== "undefined") {
            let len = plugins.length;
            for (let index = 0; index < len; index++) {
                let plugin = plugins[index];
                let subscribeMethods = plugin.getSubscribeMessageMap();
                subscribeMethods[name].call(plugin, message);
            }
        }
    }

}
