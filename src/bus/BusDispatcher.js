import {traceBusDispatch} from "./BusTrace";
import {recordBusDispatch, syncBusDispatchState} from "./BusRecorder";

export default class BusDispatcher {

    constructor() {
        this.queue = null;
        this.messageRouter = null;
        this.queueMessageHandler = this.handleQueueMessage.bind(this);
    }

    setRouter(messageRouter) {
        this.messageRouter = messageRouter;
    }

    setQueue(queue) {
        if (this.queue != null) {
            this.queue.removeEventListener("message", this.queueMessageHandler, true);
        }

        this.queue = queue;
        this.queue.addEventListener("message", this.queueMessageHandler, true);
    }

    handleQueueMessage(event) {
        let message = event.data;
        traceBusDispatch(message);
        recordBusDispatch(message);
        if (message.name === "remote") {
            return;
        }

        this.messageRouter.dispatch(message);
        syncBusDispatchState(message);
    }
}
