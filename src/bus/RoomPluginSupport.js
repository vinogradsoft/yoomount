

export default class RoomPluginSupport {

    constructor() {
        this.subscriberPlugins = new Map();
    }

    addSubscriber(subscriber, messageName) {
        var l = this.subscriberPlugins.get(messageName);

        if (typeof l === "undefined") {
            l = [];
            l.push(subscriber);
            this.subscriberPlugins.set(messageName, l);
            return;
        }
        l.push(subscriber);
    }

    removeSubscriber(subscriber) {
        this.subscriberPlugins.forEach(function (value, key, map) {
            var idx = value.indexOf(subscriber);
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
            for (var index = 0; index < len; index++) {
                let plugin = plugins[index];
                let subscribeMethods = plugin.getSubscribeMessageMap();
                subscribeMethods[name].call(plugin, message);
            }
        }
    }

}
