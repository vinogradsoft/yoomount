import HiddenPluginFactoryStrategy from "./HiddenPluginFactoryStrategy";

export default class PluginRegistrar {

    constructor(pluginStorage) {
        this.pluginStorage = pluginStorage;
        this.strategies = new Map();
        this.strategies.set('hidden', HiddenPluginFactoryStrategy);
    }

    register(PluginEnv) {
        let strategyProto = this.strategies.get(env.type);
        let factory = new strategyProto();
       factory.create(env);
    }
}