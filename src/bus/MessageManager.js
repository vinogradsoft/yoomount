export default class MessageManager {

    constructor(pluginStorage) {
        this.pluginStorage = pluginStorage;
    }

    getName() {
        return 'MessageManager';
    }

    setSender(sender) {
        this.sender = sender;
    }

    getAcceptMessageMap() {
        return {
            CHECK_BEHAVIOR_ACCEPT: this.checkAccept,
            CHECK_BEHAVIOR_SUBSCRIBE: this.checkSubscribe
        };
    }

    getSendMessageMap() {
        return [
            'DO_CHECK_ACCEPT_MESSAGES_START',
            'DO_CHECK_ACCEPT_MESSAGES_STOP',
        ];
    }

    getSubscribeMessageMap() {
        return {
            DO_CHECK_ACCEPT_MESSAGES_START: this.startMessages,
            DO_CHECK_ACCEPT_MESSAGES_STOP: this.stopMessages
        };
    }

    checkAccept(event) {
        let meta = event.meta;
        let accept = meta.state;
        let pluginName = meta.name;

        if (accept) {
            this.sender.sendMessage({
                head: 'job',
                body: {
                    name: 'DO_CHECK_ACCEPT_MESSAGES_START',
                    meta: {
                        name: pluginName
                    },
                    priority: 1
                }
            });
        } else {
            this.sender.sendMessage({
                head: 'job',
                body: {
                    name: 'DO_CHECK_ACCEPT_MESSAGES_STOP',
                    meta: {
                        name: pluginName
                    },
                    priority: 1
                }
            });
        }
    }

    startMessages(event) {
        let pluginName = event.meta.name;
        let plugin = this.pluginStorage.getPluginByName(pluginName);
        setTimeout(this.sendRemote, 0, this, plugin, 'removeFilter');
    }

    stopMessages(event) {
        let pluginName = event.meta.name;
        let plugin = this.pluginStorage.getPluginByName(pluginName);
        setTimeout(this.sendRemote, 0, this, plugin, 'addFilter');
    }

    checkSubscribe(event) {
        let meta = event.meta;
        let pluginName = meta.name;
        let subscribe = meta.state;

        if (subscribe) {
            this.sendJob('START_SUBSCRIBE_MESSAGE', pluginName);
        } else {
            this.sendJob('STOP_SUBSCRIBE_MESSAGE', pluginName);
        }
    }

    sendJob(command, name) {
        this.sender.sendMessage({
            head: 'job',
            body: {
                name: command,
                meta: {
                    name: name
                },
                priority: 1
            }
        });
    }

    sendRemote(messageManager, plugin, command) {
        let map = plugin.getAcceptMessageMap();
        let names = Object.getOwnPropertyNames(map);
        messageManager.sender.sendMessage({
            head: 'remote',
            body: {
                cmd: command,
                params: {
                    name: names
                }
            }
        });
    }

}