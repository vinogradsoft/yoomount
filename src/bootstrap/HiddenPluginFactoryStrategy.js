export default class HiddenPluginFactoryStrategy {

    constructor() {
        this.env;
    }

    isSurrogate() {
        return false;
    }
    
    setEnv(env) {
        this.env = env;
    }
    
    create() {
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