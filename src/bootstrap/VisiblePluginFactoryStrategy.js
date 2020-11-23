import SurrogatePlugin from "../bus/SurrogatePlugin";

export default class VisiblePluginFactoryStrategy {

    constructor() {
        this.env;
    }

    isSurrogate() {
        if (this.env.load === 'lazy') {
            return true;
        }
        return false;
    }

    setEnv(env) {
        this.env = env;
    }

    create() {
        if (this.isSurrogate()) {
            return;
        }

        let meta = {};

        meta.name = this.env.name;
        meta.self = this.env.self;
        if (this.env.hasOwnProperty('dependency')) {
            meta.dependency = this.env.dependency;
        }

        let job = {
            head: 'job',
            body: {
                name: 'REGISTER_PLUGIN',
                meta: meta,
                priority: 1
            }
        };

        return job;

    }
}