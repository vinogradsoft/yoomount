function createPlugInstance() {
    return {
        getName() {
            return "Plug";
        },

        getTitle() {
            return "Плагин";
        },

        getType() {
            return "hidden";
        },

        getDescription() {
            return "Тестовый скрытый плагин";
        },

        setSender(sender) {
            this.sender = sender;
        },

        getTransportMessageDescriptors() {
            return {
                accept: {
                    accept: {
                        family: "command",
                        room: "debug.plug"
                    }
                },
                publish: {
                    acceptComplite: {
                        family: "fact",
                        room: "debug.plug"
                    },
                    acceptProgress: {
                        family: "fact",
                        room: "debug.plug"
                    }
                },
                subscribe: {
                    REGISTER_COMPLETE: {
                        family: "runtime",
                        room: "platform.lifecycle"
                    }
                }
            };
        },

        getTransportHandlers() {
            return {
                accept: {
                    accept: this.accept
                },
                subscribe: {
                    REGISTER_COMPLETE: this.mouse
                }
            };
        },

        mouse(e) {
            console.log("PLUG_REGISTER_COMPLETE", e);
        },

        accept() {
            console.log("Привет я тестовый плагин и что то делаю");
            this.sender.sendMessage({
                head: "job",
                body: {
                    name: "acceptProgress",
                    meta: "Я в процессе!",
                    priority: 1
                }
            });
            this.sender.sendMessage({
                head: "job",
                body: {
                    name: "acceptComplite",
                    meta: "Я все сделал!",
                    priority: 1
                }
            });
        }
    };
}

var Plug = {
    createPlugin() {
        return createPlugInstance();
    }
};
