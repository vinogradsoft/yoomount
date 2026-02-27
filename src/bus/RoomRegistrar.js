export default class RoomRegistrar {

    constructor(pluginStorage, dispatcherContext) {
        this.pluginStorage = pluginStorage;
        this.dispatcherContext = dispatcherContext;
    }

    getName() {
        return 'RoomRegistrar';
    }

    setSender(sender) {
        this.sender = sender;
    }

    getAcceptMessageMap() {
        return {
            REGISTER_ROOM: this.register,//TODO:this.register
            UNREGISTER_ROOM: this.unregister,//TODO:this.unregister
            START_SUBSCRIBE_MESSAGE: this.startSubscribe,
            STOP_SUBSCRIBE_MESSAGE: this.stopSubscribe
        };
    }

    getSendMessageMap() {
        return [
            'REGISTER_ROOM_START',
            'REGISTER_ROOM_COMPLETE',
            'REGISTER_ROOM_ERROR',

            'UNREGISTER_ROOM_START',
            'UNREGISTER_ROOM_COMPLETE',
            'UNREGISTER_ROOM_ERROR',

            'DO_CHECK_SUBSCRIBE_MESSAGES_START',
            'DO_CHECK_SUBSCRIBE_MESSAGES_STOP',
        ];
    }

    getSubscribeMessageMap() {
        return {
            SESSION_END: this.registerAll,
            DO_CHECK_SUBSCRIBE_MESSAGES_START: this.subscribe,
            DO_CHECK_SUBSCRIBE_MESSAGES_STOP: this.unsubscribe
        };
    }

    startSubscribe(event) {
        let pluginName = event.meta.name;

        this.sender.sendMessage({
            head: 'job',
            body: {
                name: 'DO_CHECK_SUBSCRIBE_MESSAGES_START',
                meta: {
                    name: pluginName
                },
                priority: 1
            }
        });
    }

    subscribe(event) {
        let pluginName = event.meta.name;
        let plugin = this.pluginStorage.getPluginByName(pluginName);
        let subscribeMap = plugin.getSubscribeMessageMap();
        this.sender.sendMessage({
            head: 'job',
            body: {
                name: 'REGISTER_ROOM_START',
                meta: {
                    name: pluginName
                },
                priority: 1
            }
        });
        setTimeout(this.subscribeImpl, 0, this, plugin, subscribeMap);
    }

    subscribeImpl(roomRegistrar, plugin, subscribeMap) {
        let messageNames = roomRegistrar.resolveSubscribeMessageNames(subscribeMap);
        let max = messageNames.length;
        let dispatcherContext = roomRegistrar.dispatcherContext;

        for (let i = 0; i < max; i++) {
            let name = messageNames[i];
            dispatcherContext.subscribeMessage(plugin, name);
        }

        roomRegistrar.sender.sendMessage({
            head: 'job',
            body: {
                name: 'REGISTER_ROOM_COMPLETE',
                meta: {
                    name: plugin.getName()
                },
                priority: 1
            }
        });
    }

    stopSubscribe(event) {
        let pluginName = event.meta.name;
        this.sender.sendMessage({
            head: 'job',
            body: {
                name: 'DO_CHECK_SUBSCRIBE_MESSAGES_STOP',
                meta: {
                    name: pluginName
                },
                priority: 1
            }
        });
    }

    unsubscribe(event) {
        let pluginName = event.meta.name;
        let plugin = this.pluginStorage.getPluginByName(pluginName);
        let subscribeMap = plugin.getSubscribeMessageMap();

        setTimeout(this.unsubscribeImpl, 0, this, plugin, subscribeMap);
    }

    unsubscribeImpl(roomRegistrar, plugin, subscribeMap) {
        let messageNames = roomRegistrar.resolveSubscribeMessageNames(subscribeMap);
        let max = messageNames.length;
        let dispatcherContext = roomRegistrar.dispatcherContext;
        for (let i = 0; i < max; i++) {
            let name = messageNames[i];
            dispatcherContext.unsubscribeMessage(plugin, name);
        }
    }

    resolveSubscribeMessageNames(subscribeMap) {
        if (Array.isArray(subscribeMap)) {
            return subscribeMap;
        }

        if (subscribeMap == null) {
            return [];
        }

        return Object.getOwnPropertyNames(subscribeMap);
    }

    registerAll(event) {
        let history = event.meta.history;
        this.registerOf(history);
    }

    registerOf(history) {
        let max = history.length;
        for (let i = 0; i < max; i++) {
            let item = history[i];
            let plugin = this.pluginStorage.getPluginByName(item.name);
            let type = plugin.getType();

            if (type === 'hidden') {
                this.dispatcherContext.subscribeAllMessages(plugin);
                this.sender.sendMessage({
                    head: 'job',
                    body: {
                        name: 'REGISTER_ROOM_COMPLETE',
                        meta: {
                            name: item.name
                        },
                        priority: 1
                    }
                });
            } else if (type === 'visible') {
                let map = plugin.getAcceptMessageMap();
                let names = Object.getOwnPropertyNames(map);
                this.sender.sendMessage({
                    head: 'remote',
                    body: {
                        cmd: 'addFilter',
                        params: {
                            name: names
                        }
                    }
                });
            }
        }
    }
}

