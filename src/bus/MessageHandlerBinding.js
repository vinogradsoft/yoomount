export default class MessageHandlerBinding {

    constructor(plugin) {
        this.plugin = plugin;
    }

    accept(message) {
        let acceptMap = this.plugin.getAcceptMessageMap();
        let handler = acceptMap != null ? acceptMap[message.name] : null;
        if (typeof handler !== "function") {
            let pluginName = typeof this.plugin.getName === "function"
                ? this.plugin.getName()
                : this.plugin.constructor != null && typeof this.plugin.constructor.name === "string"
                    ? this.plugin.constructor.name
                    : "Plugin";
            throw new Error('Plugin "' + pluginName + '" cannot accept message "' + message.name + '"');
        }
        handler.call(this.plugin, message);
    }
}
