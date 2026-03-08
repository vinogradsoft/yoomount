import Frame from "../components/Frame";
import Bus from "../bus/Bus";
import DocumentHeadAssetLoader from "./DocumentHeadAssetLoader";
import FrameEnvironment from "./FrameEnvironment";
import PluginBootstrapPublisher from "./PluginBootstrapPublisher";
import StaticConfigProvider from "./StaticConfigProvider";

function normalizeDescriptors(descriptors) {
    if (Array.isArray(descriptors)) {
        return descriptors;
    }
    if (descriptors != null && typeof descriptors === "object") {
        return [descriptors];
    }
    return [];
}

export default class PlatformBootstrap {

    constructor({
        frameFactory = null,
        busFactory = null,
        assetLoader = new DocumentHeadAssetLoader(),
        environmentFactory = null,
        pluginPublisherFactory = null
    } = {}) {
        this.frameFactory = typeof frameFactory === "function"
            ? frameFactory
            : () => new Frame();
        this.busFactory = typeof busFactory === "function"
            ? busFactory
            : (eventQueueUrl) => new Bus(eventQueueUrl);
        this.assetLoader = assetLoader;
        this.environmentFactory = typeof environmentFactory === "function"
            ? environmentFactory
            : () => new FrameEnvironment();
        this.pluginPublisherFactory = typeof pluginPublisherFactory === "function"
            ? pluginPublisherFactory
            : (sender) => new PluginBootstrapPublisher(sender);
    }

    start(source) {
        let provider = this.resolveProvider(source);
        return provider.load().then((config) => this.bootstrap(config));
    }

    bootstrap(config) {
        let frame = this.frameFactory();
        let bus = this.createBus(config.getEventQueue());
        let environment = this.createEnvironment(config.getJsonObject());

        frame.setRuntimeConfig(config);
        frame.setBus(bus);
        this.exposeDebugBus(bus);
        this.loadSystemStyles(config.getJsonObject().styles);
        this.bindEnvironmentToBus(environment, bus);
        frame.buildFromEnvironment(environment);
        frame.setVisible(true);
        this.publishConfiguredPlugins(config.getJsonObject().plugins, bus);

        return {
            frame: frame,
            config: config,
            bus: bus
        };
    }

    createBus(eventQueueUrl) {
        let bus = this.busFactory(eventQueueUrl);
        if (bus == null || typeof bus.getSender !== "function") {
            throw new Error("PlatformBootstrap busFactory must return a Bus-like instance");
        }
        return bus;
    }

    createEnvironment(definition) {
        let environment = this.environmentFactory();
        environment.setDefinition(definition);
        return environment;
    }

    bindEnvironmentToBus(environment, bus) {
        environment.addCreationListener({
            componentCreated(event) {
                let component = event.getValue();
                component.setBus(bus);
                if (typeof component.getAcceptMessageMap === "function") {
                    bus.registerPlugin(component);
                }
            }
        });
    }

    loadSystemStyles(styles) {
        if (styles == null || !Object.prototype.hasOwnProperty.call(styles, "css")) {
            return [];
        }
        return this.assetLoader.appendAll(normalizeDescriptors(styles.css), "link");
    }

    publishConfiguredPlugins(pluginConfigs, bus) {
        let sender = bus.getSender();
        let publisher = this.pluginPublisherFactory(sender);
        return publisher.publishAll(pluginConfigs);
    }

    exposeDebugBus(bus) {
        if (typeof globalThis !== "undefined") {
            globalThis.__CH_DEBUG_BUS__ = bus;
        }
    }

    resolveProvider(source) {
        if (source && typeof source.load === "function") {
            return source;
        }
        return new StaticConfigProvider(source);
    }
}
