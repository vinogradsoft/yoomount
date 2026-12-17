function createPlug2Instance() {
    return {
        getName() {
            return "Plug2";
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
                    acceptt: {
                        family: "command",
                        room: "debug.plug2"
                    }
                },
                publish: {
                    acceptComplitee: {
                        family: "fact",
                        room: "debug.plug2"
                    },
                    acceptProgresss: {
                        family: "fact",
                        room: "debug.plug2"
                    }
                },
                subscribe: {
                    UPDATE_COMPLETE: {
                        family: "runtime",
                        room: "platform.lifecycle"
                    }
                }
            };
        },

        getTransportHandlers() {
            return {
                accept: {
                    acceptt: this.accept
                },
                subscribe: {
                    UPDATE_COMPLETE: this.mouse
                }
            };
        },

        mouse(e) {
            console.log("PLUG2_UPDATE_COMPLETE", e);
        },

        accept() {
            console.log("Привет я тестовый плагин и что то делаю");
            this.sender.sendMessage({
                head: "job",
                body: {
                    name: "acceptProgresss",
                    meta: "Я в процессе!",
                    priority: 1
                }
            });
            this.sender.sendMessage({
                head: "job",
                body: {
                    name: "acceptComplitee",
                    meta: "Я все сделал!",
                    priority: 1
                }
            });
        }
    };
}

var Plug2 = {
    createPlugin() {
        return createPlug2Instance();
    }
};
