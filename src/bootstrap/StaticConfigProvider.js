import ConfigProvider from "./ConfigProvider";
import RuntimeConfig from "./RuntimeConfig";

export default class StaticConfigProvider extends ConfigProvider {

    constructor(config = {}, options = {}) {
        super();
        this.config = config;
        this.options = options;
    }

    load() {
        if (this.config instanceof RuntimeConfig) {
            return Promise.resolve(this.config);
        }

        return Promise.resolve(new RuntimeConfig({
            jsonObject: this.resolveJsonObject(),
            eventQueue: this.resolveOption('eventQueue'),
            splashScreen: this.resolveOption('splashScreen')
        }));
    }

    resolveJsonObject() {
        if (this.config && typeof this.config === 'object' && this.config.jsonObject && typeof this.config.jsonObject === 'object') {
            return this.config.jsonObject;
        }
        if (this.config && typeof this.config === 'object') {
            return this.config;
        }
        return {};
    }

    resolveOption(name) {
        if (this.options && Object.prototype.hasOwnProperty.call(this.options, name)) {
            return this.options[name];
        }
        if (this.config && typeof this.config === 'object' && Object.prototype.hasOwnProperty.call(this.config, name)) {
            return this.config[name];
        }
        return null;
    }
}
