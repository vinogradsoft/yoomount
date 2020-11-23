export default class PluginSupport {

    constructor(plugin) {
        this.plugin = plugin;
    }

    accept(message) {
        let name = message.name;
        let acceptMap = this.plugin.getAcceptMessageMap();
        acceptMap[name].call(this.plugin, message);
    }

}

