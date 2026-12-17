// Станция хранит показания и принимает адресные команды. Интерфейс ей не нужен.
export function createStation({id, room}, samples) {
    let index = 0;
    return {
        getName: () => "Station",
        getInstanceId: () => id,
        getType: () => "hidden",
        setSender(sender) { this.sender = sender; },

        getTransportMessageDescriptors() {
            return {
                accept: {TAKE_READING: {family: "command", room}},
                publish: {TEMPERATURE_RECORDED: {family: "fact", room}}
            };
        },

        getTransportHandlers() {
            return {
                accept: {
                    TAKE_READING() {
                        const degrees = samples[index++ % samples.length];
                        this.sender.sendMessage(Yoomount.bus.createJobMessage("TEMPERATURE_RECORDED", {
                            meta: {degrees}
                        }));
                    }
                }
            };
        }
    };
}

// У каждого наблюдателя свой адрес и свой набор комнат.
export function createObserver(instanceId, filter, receive) {
    return {
        getName: () => "Observer",
        getInstanceId: () => instanceId,
        getType: () => "system",

        getTransportMessageDescriptors() {
            return {
                subscribe: {
                    TEMPERATURE_RECORDED: {family: "fact", ...filter},
                    SIGNAL_SENT: {family: "event", ...filter}
                }
            };
        },

        getTransportHandlers() {
            return {subscribe: {TEMPERATURE_RECORDED: receive, SIGNAL_SENT: receive}};
        }
    };
}
