import Sender from "./Sender";
import PluginStorage from "./PluginStorage";
import BusDispatcher from "./BusDispatcher";
import BusRouter from "./BusRouter";
import PluginLoader from "./PluginLoader";
import BusPluginRegistry from "./BusPluginRegistry";
import PluginRuntimeCoordinator from "./PluginRuntimeCoordinator";

export default class Bus {

    constructor(eventQueueUrl, {queueFactory = null} = {}) {
        this.pluginStorage = new PluginStorage();
        this.dispatcher = new BusDispatcher();
        this.messageRouter = new BusRouter();
        this.dispatcher.setRouter(this.messageRouter);

        let factory = typeof queueFactory === "function"
            ? queueFactory
            : (workerUrl) => new Worker(workerUrl);
        this.queue = factory(eventQueueUrl);
        this.dispatcher.setQueue(this.queue);

        this.sender = new Sender(this.queue);
        this.messageRouter.setSender(this.sender);
        this.pluginRegistry = new BusPluginRegistry(this.pluginStorage, this.messageRouter);

        this.pluginLoader = new PluginLoader(this.pluginRegistry);
        this.pluginRuntimeCoordinator = new PluginRuntimeCoordinator(this.pluginStorage, this.messageRouter);

        this.registerPlugin(this.pluginLoader);
        this.registerPlugin(this.pluginRuntimeCoordinator);
        this.messageRouter.subscribeDeclaredMessages(this.pluginRuntimeCoordinator);

        this.initializeTransport();
    }

    registerPlugin(plugin) {
        return this.pluginRegistry.register(plugin);
    }

    unregisterPlugin(plugin) {
        return this.pluginRegistry.unregister(plugin);
    }

    updatePlugin(plugin) {
        return this.pluginRegistry.update(plugin);
    }

    initializeTransport() {
        this.sender.sendMessage({
            head: "remote",
            body: {
                cmd: "manager",
                params: {
                    name: "FilterQueueManager"
                }
            }
        });
    }

    getSender() {
        return this.sender;
    }

    getMessageRouter() {
        return this.messageRouter;
    }

    getPluginStorage() {
        return this.pluginStorage;
    }
}
