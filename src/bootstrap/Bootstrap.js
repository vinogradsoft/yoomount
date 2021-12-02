import FrameEnvAssistant from "./FrameEnvAssistant";
import ContextSupport from "../components/ContextSupport";
import PropertyEvent from "../components/event/PropertyEvent";
import Bus from "../bus/Bus";
import PluginFactory from "./PluginFactory";
import DependencyFactory from "./DependencyFactory";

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
        let evt = new PropertyEvent(this, 'MASTER_CHANGED', oldValue, master);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getMaster() {
        return this.master;
    }

    setBus(bus) {
        let oldValue = this.bus;
        this.bus = bus;
        let evt = new PropertyEvent(this, 'BUS_CHANGED', oldValue, bus);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    setSystemStyles(styles) {
        let oldValue = this.styles;
        this.styles = styles;
        let evt = new PropertyEvent(this, 'SYSTEM_STYLES_CHANGED', oldValue, styles);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    setPluginEnvironment(env) {
        let oldValue = this.envPlugin;
        this.envPlugin = env;
        let evt = new PropertyEvent(this, 'PLUGINS_ENV_CHANGED', oldValue, env);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    setFrameEnvironment(env) {
        let oldValue = this.envFrame;
        this.envFrame = env;
        let evt = new PropertyEvent(this, 'FRAME_ENV_CHANGED', oldValue, env);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    setEventQueueURL(url) {
        let oldValue = this.eventQueueURL;
        this.eventQueueURL = url;
        let evt = new PropertyEvent(this, 'EVENT_QUEUE_URL_CHANGED', oldValue, url);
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

    firePropertyChange(propertyEvent) {
        let master = propertyEvent.getNewValue();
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

    firePropertyChange(propertyEvent) {
        let url = propertyEvent.getNewValue();
        let bus = new Bus(url);
        this.bootstrap.setBus(bus);
    }

}

class SystemStyleHandler {

    constructor(bootstrap) {
        this.bootstrap = bootstrap;
        this.bootstrap.addPropertyChengeListener(this, 'SYSTEM_STYLES_CHANGED');
    }
//TODO: пересмотреть
    firePropertyChange(propertyEvent) {
        let styles = propertyEvent.getNewValue();
        if (!styles.hasOwnProperty('css')) {
            return;
        }
        let dependencyFactory = new DependencyFactory();
        dependencyFactory.create(styles.css,'link');
    }
}

class FrameHandler {
    constructor(bootstrap) {
        this.bootstrap = bootstrap;
        this.bootstrap.addPropertyChengeListener(this, 'FRAME_ENV_CHANGED');
    }

    firePropertyChange(propertyEvent) {
        let env = propertyEvent.getNewValue();
        this.bootstrap.frame.buildOf(env);
        this.bootstrap.frame.setVisible(true);
    }
}

class PluginHandler {
    constructor(bootstrap) {
        this.bootstrap = bootstrap;
        this.bootstrap.addPropertyChengeListener(this, 'PLUGINS_ENV_CHANGED');
    }

    firePropertyChange(propertyEvent) {
        //TODO: btoa везде заменить на альтернативу
        let id = 'Plugin-' + btoa(Math.random()).substring(0, 12);
        let env = propertyEvent.getNewValue();
        let max = env.length;
        let pluginFactory = new PluginFactory(this.bootstrap.bus);
        this.sessionInit(id, max);

        for (let i = 0; i < max; i++) {
            let pEnv = env[i];
            pluginFactory.executeRegister(pEnv, id);
        }
        this.sessionFinal(id);
    }

    sessionInit(id, count) {
        this.bootstrap.bus.getSender().sendMessage({
            head: 'job',
            body: {
                name: 'SESSION_INIT',
                meta: {id: id, countActivity: count},
                priority: 1
            }
        });
    }

    sessionFinal(id) {
        this.bootstrap.bus.getSender().sendMessage({
            head: 'job',
            body: {
                name: 'SESSION_FINAL',
                meta: id,
                priority: 1
            }
        });
    }
}