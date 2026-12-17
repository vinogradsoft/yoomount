import {traceBusSend} from "./BusTrace";
import {recordBusSend} from "./BusRecorder";
import {enrichBusMessageTrace} from "./BusMessageTrace";

export default class Sender {

    constructor(queueTransport, {bus = null} = {}) {
        this.queueTransport = queueTransport;
        this.bus = bus;
    }

    getBus() {
        return this.bus;
    }

    sendMessage(event) {
        if (this.bus?.isDisposed?.()) return;
        let nextEvent = enrichBusMessageTrace(event, {
            currentCausality: this.bus != null && typeof this.bus.getCurrentBusMessageCausality === "function"
                ? this.bus.getCurrentBusMessageCausality()
                : null,
            createMessageId: this.bus != null && typeof this.bus.createBusMessageId === "function"
                ? () => this.bus.createBusMessageId()
                : null
        });

        traceBusSend(nextEvent);
        recordBusSend(nextEvent, {bus: this.bus});
        this.queueTransport.postMessage(nextEvent);
    }

}
