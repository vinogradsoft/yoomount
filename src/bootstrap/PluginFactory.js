import HiddenPluginFactoryStrategy from "./HiddenPluginFactoryStrategy";
import VisiblePluginFactoryStrategy from "./VisiblePluginFactoryStrategy";

export default class PluginFactory {

    constructor(bus) {
        this.strategies = new Map();
        this.strategies.set('hidden', new HiddenPluginFactoryStrategy());
        this.strategies.set('visible', new VisiblePluginFactoryStrategy());
        this.bus = bus;
    }

    executeRegister(env, sessionId) {
        let type = env.type;
        let factory = this.strategies.get(type);

        factory.setEnv(env);

        if (factory.isSurrogate()) {
            //Surrogate rgister
            return;
        }

        let jobPluginRegister = factory.create();
        jobPluginRegister.body.sessionId = sessionId;

        let sender = this.bus.getSender();
        sender.sendMessage(jobPluginRegister);

        if (Reflect.has(env, 'menus')) {
            let menus = {menus: env.menus, initial: env.initial, name: env.name};
            let job = {
                head: 'job',
                body: {
                    name: 'CREATE_MENU_ITEMS',
                    meta: menus,
                    priority: 1
                }
            };
            sender.sendMessage(job);
        }
    }
}