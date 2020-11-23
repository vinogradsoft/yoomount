import FrameEnvAssistant from "./FrameEnvAssistant";
import ContextSupport from "../components/ContextSupport";
import PropertyEvent from "../components/event/PropertyEvent";
import Bus from "../bus/Bus";
import CssFactory from "./CssFactory";
import PluginFactory from "./PluginFactory";

export default class Bootstrap {

    constructor(frame) {
        this.frame = frame;
        this.master;
        this.contextSupport = new ContextSupport();
        this.pluginHandler = new PluginHandler(this);
        this.systemStyleHandler = new SystemStyleHandler(this);
        this.envExtractor = new EnvExtractor(this);
        this.busHandler = new BusHandler(this);
        this.frameHandler = new FrameHandler(this);
        this.envPlugin;
        this.envFrame;
        this.styles;
        this.bus;
    }

    setMaster(master) {
        let oldValue = this.master;
        this.master = master;
        var evt = new PropertyEvent(this, 'MASTER_CHANGED', oldValue, master);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getMaster() {
        return this.master;
    }

    setBus(bus) {
        let oldValue = this.bus;
        this.bus = bus;
        var evt = new PropertyEvent(this, 'BUS_CHANGED', oldValue, bus);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    setSystemStyles(styles) {
        let oldValue = this.styles;
        this.styles = styles;
        var evt = new PropertyEvent(this, 'SYSTEM_STYLES_CHANGED', oldValue, styles);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    setPluginEnvironment(env) {
        let oldValue = this.envPlugin;
        this.envPlugin = env;
        var evt = new PropertyEvent(this, 'PLUGINS_ENV_CHANGED', oldValue, env);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    setFrameEnvironment(env) {
        let oldValue = this.envFrame;
        this.envFrame = env;
        var evt = new PropertyEvent(this, 'FRAME_ENV_CHANGED', oldValue, env);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    setEventQueueURL(url) {
        let oldValue = this.eventQueueURL;
        this.eventQueueURL = url;
        var evt = new PropertyEvent(this, 'EVENT_QUEUE_URL_CHANGED', oldValue, url);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    addPropertyChengeListener(l, propName) {
        this.contextSupport.getSupport(this).addPropertyChengeListener(l, propName);
    }

    removePropertyChengeListener(l) {
        this.contextSupport.getSupport(this).removePropertyChengeListener(l);
    }

}

class EnvExtractor {

    constructor(bootstrap) {
        this.bootstrap = bootstrap;
        this.bootstrap.addPropertyChengeListener(this, 'MASTER_CHANGED');
        this.environment;
        this.plugins;
        this.eventQueue;
        this.systemStyle;
    }

    installPropperty() {
        this.bootstrap.setSystemStyles(this.systemStyle);
        this.bootstrap.setEventQueueURL(this.eventQueue);
        var pluginStorage = this.bootstrap.bus.getPluginStorage();

        var bus = this.bootstrap.bus;
        this.environment.addFactoryListener({
            start(evt) {

            },
            componentCreated(evt) {
                let component = evt.getValue();
                if (Reflect.has(component, 'getName')) {
                    pluginStorage.registerPlugin(component);
                    component.setBus(bus);
                }
            },
            complete(evt) {

            }
        });
        this.bootstrap.setFrameEnvironment(this.environment);
        this.bootstrap.setPluginEnvironment(this.plugins);
    }

    firePropertyChange(proppertyEvent) {
        let master = proppertyEvent.getNewValue();
        let jsonObject = master.getJsonObject();

        this.extractSystemStyles(jsonObject);
        this.extractEventQueueURL(master);
        this.extractPluginEnv(jsonObject);
        this.extractFrameEnv(jsonObject);
        this.installPropperty();
    }

    extractFrameEnv(jsonObject) {
        let environment = new FrameEnvAssistant();
        environment.setEnvironment(jsonObject);
        this.environment = environment;
    }

    extractPluginEnv(jsonObject) {
        this.plugins = jsonObject.plugins;
    }

    extractEventQueueURL(master) {
        this.eventQueue = master.getEventQueue();
    }

    extractSystemStyles(jsonObject) {
        this.systemStyle = jsonObject.styles;
    }

}

class BusHandler {

    constructor(bootstrap) {
        this.bootstrap = bootstrap;
        this.bootstrap.addPropertyChengeListener(this, 'EVENT_QUEUE_URL_CHANGED');
    }

    firePropertyChange(proppertyEvent) {
        let url = proppertyEvent.getNewValue();
        let bus = new Bus(url);
        this.bootstrap.setBus(bus);
    }

}

class SystemStyleHandler {
    constructor(bootstrap) {
        this.bootstrap = bootstrap;
        this.bootstrap.addPropertyChengeListener(this, 'SYSTEM_STYLES_CHANGED');
    }

    firePropertyChange(proppertyEvent) {
        let styles = proppertyEvent.getNewValue();
        let cssFactory = new CssFactory();
        cssFactory.create(styles);
    }
}

class FrameHandler {
    constructor(bootstrap) {
        this.bootstrap = bootstrap;
        this.bootstrap.addPropertyChengeListener(this, 'FRAME_ENV_CHANGED');
    }

    firePropertyChange(proppertyEvent) {
        let env = proppertyEvent.getNewValue();
        this.bootstrap.frame.buildOf(env);
        this.bootstrap.frame.setVisible(true);
    }
}

class PluginHandler {
    constructor(bootstrap) {
        this.bootstrap = bootstrap;
        this.bootstrap.addPropertyChengeListener(this, 'PLUGINS_ENV_CHANGED');
    }

    firePropertyChange(proppertyEvent) {
        let id = 'Plugin-' + btoa(Math.random()).substring(0, 12);
        let env = proppertyEvent.getNewValue();
        let max = env.length;
        let pliginFactory = new PluginFactory(this.bootstrap.bus);
        this.sessionInit(id, max);

        for (var i = 0; i < max; i++) {
            let pEnv = env[i];
            pliginFactory.executeRegister(pEnv, id);
        }
        this.sessionFinal(id);
    }

    sessionInit(id, count) {
        let message = {
            head: 'job',
            body: {
                name: 'SESSION_INIT',
                meta: {id: id, countActivity: count},
                priority: 1
            }
        };
        let sender = this.bootstrap.bus.getSender();
        sender.sendMessage(message);
    }

    sessionFinal(id) {
        let message = {
            head: 'job',
            body: {
                name: 'SESSION_FINAL',
                meta: id,
                priority: 1
            }
        };
        let sender = this.bootstrap.bus.getSender();
        sender.sendMessage(message);
    }
}