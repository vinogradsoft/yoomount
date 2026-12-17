import {traceBusDispatch} from "./BusTrace";
import {recordBusDispatch, syncBusDispatchState} from "./BusRecorder";

export default class BusDispatcher {

    constructor({bus = null} = {}) {
        this.bus = bus;
        this.queueTransport = null;
        this.messageRouter = null;
        this.queueMessageHandler = this.handleQueueMessage.bind(this);
    }

    setRouter(messageRouter) {
        this.messageRouter = messageRouter;
    }

    setQueueTransport(queueTransport) {
        if (this.queueTransport != null) {
            this.queueTransport.removeEventListener("message", this.queueMessageHandler, true);
        }

        this.queueTransport = queueTransport;
        this.queueTransport?.addEventListener("message", this.queueMessageHandler, true);
    }

    handleQueueMessage(event) {
        let message = event.data;
        try {
            if (this.bus != null && typeof this.bus.applyCausalityPolicy === "function") {
                this.bus.applyCausalityPolicy(message);
            }
            traceBusDispatch(message);
            recordBusDispatch(message, {bus: this.bus});
            if (message.name === "remote") {
                return;
            }

            let releaseCausality = this.bus != null && typeof this.bus.pushCurrentBusMessageCausality === "function"
                ? this.bus.pushCurrentBusMessageCausality(message)
                : null;
            try {
                this.messageRouter.dispatch(message);
                syncBusDispatchState(message, {bus: this.bus});
            } finally {
                if (typeof releaseCausality === "function") {
                    releaseCausality();
                }
            }
        } catch (error) {
            if (this.bus != null && typeof this.bus.recordDispatchError === "function") {
                try {
                    this.bus.recordDispatchError(error, message);
                } catch (recordError) {
                }
            }
            throw error;
        }
    }
}
