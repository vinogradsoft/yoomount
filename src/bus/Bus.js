import Sender from "./Sender";
import PluginStorage from "./PluginStorage";
import Dispatcher from "./Dispatcher";
import DispatcherContext from "./DispatcherContext";
import PluginLoader from "./PluginLoader";
import RoomRegistrar from "./RoomRegistrar";
import MessageManager from "./MessageManager";
import { WorkerFactory } from "../workers";

export default class Bus {

    constructor(eventQueueUrl) {
        this.pluginStorage = new PluginStorage();
        this.dispatcher = new Dispatcher();

        this.dispatcherContext = new DispatcherContext();
        this.dispatcher.setContext(this.dispatcherContext);
        
        // Создаём Event Dispatcher Thread (EDT) для обработки событий
        // EDT гарантирует асинхронную обработку без блокировки UI
        if (eventQueueUrl) {
            // Обратная совместимость - если передан URL, используем его
            this.queue = new Worker(eventQueueUrl);
        } else {
            // Новый способ - создаём EDT через фабрику
            this.queue = WorkerFactory.createEventDispatcher();
        }

        this.dispatcher.setQueue(this.queue);
        let psListener = new PluginStorageListener();
        psListener.setDispatcherContext(this.dispatcherContext);
        this.pluginStorage.addStorageListener(psListener);

        this.sender = new Sender(this.queue);
        this.messageManager = new MessageManager(this.pluginStorage);
        this.dispatcherContext.setSender(this.sender);
        let pluginLoader = new PluginLoader(this.pluginStorage);
        this.pluginStorage.registerPlugin(pluginLoader);
        this.roomRegistrar = new RoomRegistrar(this.pluginStorage, this.dispatcherContext);

        this.pluginStorage.registerPlugin(this.roomRegistrar);
        this.dispatcherContext.subscribeAllMessages(this.roomRegistrar);
        
        this.pluginStorage.registerPlugin(this.messageManager);
        this.dispatcherContext.subscribeAllMessages(this.messageManager);

        this.sender.sendMessage({
            head: 'remote',
            body: {
                cmd: 'manager',
                params: {
                    name: 'FilterQueueManager'
                }
            }
        });
    }

    getSender() {
        return this.sender;
    }

    getMessageManager() {
        return this.messageManager;
    }

    getRoomRegistrar() {
        return this.roomRegistrar;
    }

    getDispatcherContext() {
        return this.dispatcherContext;
    }

    getDispatcher() {
        return this.dispatcher;
    }

    getPluginStorage() {
        return this.pluginStorage;
    }

}

class PluginStorageListener {

    constructor() {

    }

    setDispatcherContext(dispatcherContext) {
        this.dispatcherContext = dispatcherContext;
    }

    register(event) {
        let data = event.getData();
        this.dispatcherContext.registerPlugin(data.plugin);
    }

    unregister(event) {
        let data = event.getData();
        this.dispatcherContext.unregisterPlugin(data.plugin);
    }

    update(event) {
        let data = event.getData();
        this.dispatcherContext.updatePlugin(data.removed, data.plugin);
    }
}
