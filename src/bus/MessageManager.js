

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

    checkAccept(e) {
        let meta = e.meta;
        let accept = meta.state;
        let pluginName = meta.name;

        if (accept) {
            let messageDoStart = {
                head: 'job',
                body: {
                    name: 'DO_CHECK_ACCEPT_MESSAGES_START',
                    meta: {
                        name: pluginName
                    },
                    priority: 1
                }
            };
            this.sender.sendMessage(messageDoStart);
        } else {
            let messageDoStop = {
                head: 'job',
                body: {
                    name: 'DO_CHECK_ACCEPT_MESSAGES_STOP',
                    meta: {
                        name: pluginName
                    },
                    priority: 1
                }
            };
            this.sender.sendMessage(messageDoStop);
        }
    }

    startMessages(e) {
        let pluginName = e.meta.name;
        let plugin = this.pluginStorage.getPluginByName(pluginName);
        setTimeout(this.sendRemote, 0,this, plugin, 'removeFilter');
    }

    stopMessages(e) {
        let pluginName = e.meta.name;
        let plugin = this.pluginStorage.getPluginByName(pluginName);
        setTimeout(this.sendRemote, 0,this, plugin, 'addFilter');
    }

    checkSubscribe(e) {
        let meta = e.meta;
        let pluginName = meta.name;
        let subscribe = meta.state;

        if (subscribe) {
            this.sendJob('START_SUBSCRIBE_MESSAGE', pluginName);
        } else {
            this.sendJob('STOP_SUBSCRIBE_MESSAGE', pluginName);
        }
    }

    sendJob(command, name) {
        let job = {
            head: 'job',
            body: {
                name: command,
                meta: {
                    name: name
                },
                priority: 1
            }
        };
        this.sender.sendMessage(job);
    }

    sendRemote(mManager, plugin, command) {
        let map = plugin.getAcceptMessageMap();
        let names = Object.getOwnPropertyNames(map);
        var remote = {
            head: 'remote',
            body: {
                cmd: command,
                params: {
                    name: names
                }
            }
        };
        mManager.sender.sendMessage(remote);
    }

}