export default class HiddenPluginFactoryStrategy {

    isSurrogate() {
        return false;
    }

    setEnv(env) {
        this.env = env;
    }

    create() {
        if (this.isSurrogate()) {
            return;
        }
        let meta = {
            name: this.env.name,
            self: this.env.self
        };
        if (this.env.hasOwnProperty('dependency')) {
            meta.dependency = this.env.dependency;
        }

        return {
            head: 'job',
            body: {
                name: 'REGISTER_PLUGIN',
                meta: meta,
                priority: 1
            }
        };
    }
}