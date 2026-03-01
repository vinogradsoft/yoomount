import FrameEnvAssistant from "./FrameEnvAssistant";
import ContextSupport from "../components/ContextSupport";
import PropertyEvent from "../components/event/PropertyEvent";
import Bus from "../bus/Bus";
import PluginFactory from "./PluginFactory";
import DependencyFactory from "./DependencyFactory";
import BuiltinDocumentWorkbenchInstaller from "./BuiltinDocumentWorkbenchInstaller";

export default class Bootstrap {

    constructor(frame) {
        this.frame = frame;
        this.legacyMaster = null;
        this.runtimeConfig = null;
        this.contextSupport = new ContextSupport();
        this.pluginHandler = new PluginHandler(this);
        this.systemStyleHandler = new SystemStyleHandler(this);
        this.envExtractor = new EnvExtractor(this);
        this.busHandler = new BusHandler(this);
        this.frameHandler = new FrameHandler(this);
        this.builtinDocumentWorkbenchInstaller = new BuiltinDocumentWorkbenchInstaller({
            frame: frame
        });
        this.envPlugin;
        this.envFrame;
        this.styles;
        this.bus;
    }

    setMaster(master) {
        let oldValue = this.legacyMaster;
        this.legacyMaster = master;
        this.setRuntimeConfig(master);
        let event = new PropertyEvent(this, 'MASTER_CHANGED', oldValue, master);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getMaster() {
        if (this.legacyMaster != null) {
            return this.legacyMaster;
        }
        return this.runtimeConfig;
    }

    setRuntimeConfig(runtimeConfig) {
        let oldValue = this.runtimeConfig;
        this.runtimeConfig = runtimeConfig;
        let event = new PropertyEvent(this, 'RUNTIME_CONFIG_CHANGED', oldValue, runtimeConfig);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getRuntimeConfig() {
        return this.runtimeConfig;
    }

    setBus(bus) {
        let oldValue = this.bus;
        this.bus = bus;
        let event = new PropertyEvent(this, 'BUS_CHANGED', oldValue, bus);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setSystemStyles(styles) {
        let oldValue = this.styles;
        this.styles = styles;
        let event = new PropertyEvent(this, 'SYSTEM_STYLES_CHANGED', oldValue, styles);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setPluginEnvironment(env) {
        let oldValue = this.envPlugin;
        this.envPlugin = env;
        let event = new PropertyEvent(this, 'PLUGINS_ENV_CHANGED', oldValue, env);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setFrameEnvironment(env) {
        let oldValue = this.envFrame;
        this.envFrame = env;
        let event = new PropertyEvent(this, 'FRAME_ENV_CHANGED', oldValue, env);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setEventQueueURL(url) {
        let oldValue = this.eventQueueURL;
        this.eventQueueURL = url;
        let event = new PropertyEvent(this, 'EVENT_QUEUE_URL_CHANGED', oldValue, url);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    addPropertyChangeListener(listener, propName) {
        this.contextSupport.getSupport(this).addPropertyChangeListener(listener, propName);
    }

    removePropertyChangeListener(listener) {
        this.contextSupport.getSupport(this).removePropertyChangeListener(listener);
    }

}

class EnvExtractor {

    constructor(bootstrap) {
        this.bootstrap = bootstrap;
        this.bootstrap.addPropertyChangeListener(this, 'RUNTIME_CONFIG_CHANGED');
        this.environment;
        this.plugins;
        this.eventQueue;
        this.systemStyle;
    }

    installProperty() {
        this.bootstrap.setSystemStyles(this.systemStyle);
        this.bootstrap.setEventQueueURL(this.eventQueue);
        let pluginStorage = this.bootstrap.bus.getPluginStorage();

        let bus = this.bootstrap.bus;
        this.environment.addFactoryListener({
            start(event) {

            },
            componentCreated(event) {
                let component = event.getValue();
                if (Reflect.has(component, 'getName')) {
                    pluginStorage.registerPlugin(component);
                    component.setBus(bus);
                }
            },
            complete(event) {

            }
        });
        this.bootstrap.setFrameEnvironment(this.environment);
        this.bootstrap.setPluginEnvironment(this.plugins);
    }

    firePropertyChange(propertyEvent) {
        let runtimeConfig = propertyEvent.getNewValue();
        let jsonObject = runtimeConfig.getJsonObject();

        this.extractSystemStyles(jsonObject);
        this.extractEventQueueURL(runtimeConfig);
        this.extractPluginEnv(jsonObject);
        this.extractFrameEnv(jsonObject);
        this.installProperty();
    }

    extractFrameEnv(jsonObject) {
        let environment = new FrameEnvAssistant();
        environment.setEnvironment(jsonObject);
        this.environment = environment;
    }

    extractPluginEnv(jsonObject) {
        this.plugins = jsonObject.plugins;
    }

    extractEventQueueURL(runtimeConfig) {
        this.eventQueue = runtimeConfig.getEventQueue();
    }

    extractSystemStyles(jsonObject) {
        this.systemStyle = jsonObject.styles;
    }

}

class BusHandler {

    constructor(bootstrap) {
        this.bootstrap = bootstrap;
        this.bootstrap.addPropertyChangeListener(this, 'EVENT_QUEUE_URL_CHANGED');
    }

    firePropertyChange(propertyEvent) {
        let url = propertyEvent.getNewValue();
        let bus = new Bus(url);
        if (typeof globalThis !== 'undefined') {
            globalThis.__CH_DEBUG_BUS__ = bus;
        }
        this.bootstrap.setBus(bus);
    }

}

class SystemStyleHandler {

    constructor(bootstrap) {
        this.bootstrap = bootstrap;
        this.bootstrap.addPropertyChangeListener(this, 'SYSTEM_STYLES_CHANGED');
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
        this.bootstrap.addPropertyChangeListener(this, 'FRAME_ENV_CHANGED');
    }

    firePropertyChange(propertyEvent) {
        let env = propertyEvent.getNewValue();
        this.bootstrap.builtinDocumentWorkbenchInstaller.uninstall();
        this.bootstrap.frame.buildOf(env);
        this.bootstrap.frame.setVisible(true);
        this.bootstrap.builtinDocumentWorkbenchInstaller.install({
            frame: this.bootstrap.frame
        });
    }
}

class PluginHandler {
    constructor(bootstrap) {
        this.bootstrap = bootstrap;
        this.bootstrap.addPropertyChangeListener(this, 'PLUGINS_ENV_CHANGED');
    }

    firePropertyChange(propertyEvent) {
        //TODO: btoa везде заменить на альтернативу
        let id = 'Plugin-' + btoa(Math.random()).substring(0, 12);
        let env = propertyEvent.getNewValue();
        let max = env.length;
        let pluginFactory = new PluginFactory(this.bootstrap.bus);
        this.sessionInit(id, max);

        for (let i = 0; i < max; i++) {
            pluginFactory.executeRegister(env[i], id);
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
