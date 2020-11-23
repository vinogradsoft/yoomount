

export default class SurrogatePluginSupport {

    constructor(plugin) {
        this.plugin = plugin;
    }

    accept(message) {
        this.plugin.accept(message);
    }

}

