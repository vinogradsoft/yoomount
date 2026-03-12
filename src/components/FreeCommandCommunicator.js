import {createJobMessage} from "../bus/BusJobMessage";

export default class FreeCommandCommunicator {

    constructor(sender) {
        this.sender = sender;
    }

    communication(command, data = {}, {
        family = null,
        room = null
    } = {}) {
        this.sender.sendMessage(createJobMessage(command, {
            meta: data,
            family: typeof family === "string" ? family : null,
            room: typeof room === "string" ? room : null,
            priority: 1
        }));
    }

}
