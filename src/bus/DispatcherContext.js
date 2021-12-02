import PluginSupport from "./PluginSupport";
import SurrogatePluginSupport from "./SurrogatePluginSupport";
import RoomPluginSupport from "./RoomPluginSupport";
import SurrogatePlugin from "./SurrogatePlugin";

var dispatcherContextInstance = null;
export default class DispatcherContext {

    constructor() {
        if (!dispatcherContextInstance) {
            this.supports = new Map();
            this.sender;
            dispatcherContextInstance = this;
        }
        return dispatcherContextInstance;
    }

    setSender(sender) {
        this.sender = sender;
    }

    getSender() {
        return this.sender;
    }

    registerPlugin(plugin) {
        let support;

        plugin.setSender(this.sender);

        if (plugin instanceof SurrogatePlugin) {
            support = new SurrogatePluginSupport(plugin);
        } else {
            support = new PluginSupport(plugin);
        }

        let acceptMap = plugin.getAcceptMessageMap();

        for (let messageName in acceptMap) {
            if (this.supports.has(messageName)) {
                throw new Error('Message ' + messageName + ' already registered!');
            }
            this.supports.set(messageName, support);
        }

        if (!Reflect.has(plugin, 'getSendMessageMap')) {
            return;
        }
        let sendMap = plugin.getSendMessageMap();

        if (sendMap == null) {
            return;
        }

        let subscribeSupport = new RoomPluginSupport();
        let max = sendMap.length;
        for (let i = 0; i < max; i++) {
            let messageName = sendMap[i];
            if (this.supports.has(messageName)) {
                throw new Error('Message ' + messageName + ' already registered!');
            }
            this.supports.set(messageName, subscribeSupport);
        }
    }

    unregisterPlugin(plugin) {
        let acceptMap = plugin.getAcceptMessageMap();

        for (let messageName in acceptMap) {
            this.supports.delete(messageName);
        }

        if (!Reflect.has(plugin, 'getSendMessageMap')) {
            return;
        }

        let sendMap = plugin.getSendMessageMap();
        let max = sendMap.length;

        for (let i = 0; i < max; i++) {
            let messageName = sendMap[i];
            let support = this.supports.get(messageName);
            support.clearSubscribers();
            this.supports.delete(messageName);
        }
    }

    updatePlugin(oldPlugin, newPlugin) {
        let roomSupport;
        let oldAcceptMap = oldPlugin.getAcceptMessageMap();

        if (oldAcceptMap != null) {
            for (let messageName in oldAcceptMap) {
                this.supports.delete(messageName);
            }
        }

        if (Reflect.has(oldPlugin, 'getSendMessageMap')) {
            let sendMap = oldPlugin.getSendMessageMap();
            let max = sendMap.length;
            if (max > 0) {
                let messageName = sendMap[0];
                roomSupport = this.supports.get(messageName);
            }
        }

        newPlugin.setSender(this.sender);

        let newSupport = new PluginSupport(newPlugin);

        let acceptMap = newPlugin.getAcceptMessageMap();

        for (let messageName in acceptMap) {
            if (this.supports.has(messageName)) {
                throw new Error('Message ' + messageName + ' already registered!');
            }
            this.supports.set(messageName, newSupport);
        }

        if (!Reflect.has(newPlugin, 'getSendMessageMap')) {
            return;
        }

        let sendMap = newPlugin.getSendMessageMap();

        if (sendMap == null) {
            return;
        }

        let max = sendMap.length;
        for (let i = 0; i < max; i++) {
            let messageName = sendMap[i];
            if (!this.supports.has(messageName)) {
                this.supports.set(messageName, roomSupport);
            }
        }
    }

    subscribeAllMessages(plugin) {
        if (!Reflect.has(plugin, 'getSubscribeMessageMap')) {
            return;
        }

        let messages = plugin.getSubscribeMessageMap();
        let entries = Object.entries(messages);

        for (let [key, value] of entries) {
            let support = this.getSupport(key);
            support.addSubscriber(plugin, key);
        }
    }

    subscribeMessage(plugin, messageName) {
        let support = this.getSupport(messageName);
        support.addSubscriber(plugin, messageName);
    }

    unsubscribeMessage(plugin, messageName) {
        let support = this.getSupport(messageName);
        support.removeSubscriber(plugin);
    }

    getSupport(messageName) {
        if (!this.supports.has(messageName)) {
            throw new Error('Messages with the name ' + messageName + ' is not registered!');
        }
        return this.supports.get(messageName);
    }

}