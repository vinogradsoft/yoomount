

export default class RoomRegistrar {

    constructor(pluginStorage, dispatcherContext) {
        this.pluginStorage = pluginStorage;
        this.dispatcherContext = dispatcherContext;
        this.sender;
    }

    getName() {
        return 'RoomRegistrar';
    }

    setSender(sender) {
        this.sender = sender;
    }

    getAcceptMessageMap() {
        return {
            REGISTER_ROOM: this.register,
            UNREGISTER_ROOM: this.unregister,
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

    startSubscribe(e) {
        let pluginName = e.meta.name;
        let job = {
            head: 'job',
            body: {
                name: 'DO_CHECK_SUBSCRIBE_MESSAGES_START',
                meta: {
                    name: pluginName
                },
                priority: 1
            }
        };
        this.sender.sendMessage(job);
    }

    subscribe(e) {
        let pluginName = e.meta.name;
        let plugin = this.pluginStorage.getPluginByName(pluginName);
        let subscribeMap = plugin.getSubscribeMessageMap();
        let job = {
            head: 'job',
            body: {
                name: 'REGISTER_ROOM_START',
                meta: {
                    name: pluginName
                },
                priority: 1
            }
        };
        this.sender.sendMessage(job);
        setTimeout(this.subscribeImpl, 0, this, plugin, subscribeMap);
    }

    subscribeImpl(roomRegistrar, plugin, subscribeMap) {

        let max = subscribeMap.length;
        let dispatcherContext = roomRegistrar.dispatcherContext;
        for (var i = 0; i < max; i++) {
            let name = subscribeMap[i];
            dispatcherContext.subscribeMessage(plugin, name);
        }
        let job = {
            head: 'job',
            body: {
                name: 'REGISTER_ROOM_COMPLETE',
                meta: {
                    name: plugin.getName()
                },
                priority: 1
            }
        };
        roomRegistrar.sender.sendMessage(job);
    }

    stopSubscribe(e) {
        let pluginName = e.meta.name;
        let job = {
            head: 'job',
            body: {
                name: 'DO_CHECK_SUBSCRIBE_MESSAGES_STOP',
                meta: {
                    name: pluginName
                },
                priority: 1
            }
        };
        this.sender.sendMessage(job);
    }

    unsubscribe(e) {
        let pluginName = e.meta.name;
        let plugin = this.pluginStorage.getPluginByName(pluginName);
        let subscribeMap = plugin.getSubscribeMessageMap();

        setTimeout(this.unsubscribeImpl, 0, this, plugin, subscribeMap);
    }

    unsubscribeImpl(roomRegistrar, plugin, subscribeMap) {
        let max = subscribeMap.length;
        let dispatcherContext = roomRegistrar.dispatcherContext;
        for (var i = 0; i < max; i++) {
            let name = subscribeMap[i];
            dispatcherContext.unsubscribeMessage(plugin, name);
        }
    }

    registerAll(e) {
        let history = e.meta.history;
        this.registerOf(history);
    }

    registerOf(history) {
        let max = history.length;
        for (var i = 0; i < max; i++) {
            let item = history[i];
            let plugin = this.pluginStorage.getPluginByName(item.name);
            let type = plugin.getType();

            if (type === 'hidden') {
                this.dispatcherContext.subscribeAllMessages(plugin);
                let job = {
                    head: 'job',
                    body: {
                        name: 'REGISTER_ROOM_COMPLETE',
                        meta: {
                            name: item.name
                        },
                        priority: 1
                    }
                };
                this.sender.sendMessage(job);
            } else if (type === 'visible') {
                let map = plugin.getAcceptMessageMap();
                let names = Object.getOwnPropertyNames(map);
                var remote = {
                    head: 'remote',
                    body: {
                        cmd: 'addFilter',
                        params: {
                            name: names
                        }
                    }
                };
                this.sender.sendMessage(remote);
            }
        }
    }
}

