import {resolveAcceptedTransportHandlers} from "./TransportHandlerContract";

export default class MessageHandlerBinding {

    constructor(plugin, pluginRuntimeCoordinator = null) {
        this.plugin = plugin;
        this.pluginRuntimeCoordinator = pluginRuntimeCoordinator;
    }

    getPlugin() {
        return this.plugin;
    }

    accept(message) {
        if (this.pluginRuntimeCoordinator != null
            && typeof this.pluginRuntimeCoordinator.canDispatchAcceptedMessage === "function"
            && this.pluginRuntimeCoordinator.canDispatchAcceptedMessage(this.plugin, message) !== true) {
            return false;
        }

        let acceptHandlers = resolveAcceptedTransportHandlers(this.plugin);
        let handler = acceptHandlers[message.name];
        if (typeof handler !== "function") {
            let pluginName = typeof this.plugin.getName === "function"
                ? this.plugin.getName()
                : this.plugin.constructor != null && typeof this.plugin.constructor.name === "string"
                    ? this.plugin.constructor.name
                    : "Plugin";
            throw new Error('Plugin "' + pluginName + '" cannot accept message "' + message.name + '"');
        }
        handler.call(this.plugin, message);
        return true;
    }
}
