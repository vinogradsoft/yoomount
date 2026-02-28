
import {traceBusDispatch} from "./BusTrace";
import {recordBusDispatch, syncBusDispatchState} from "./BusRecorder";

export default class Dispatcher {

    setContext(context) {
        this.dispatcherContext = context;
    }

    getContext() {
        return this.dispatcherContext;
    }

    setQueue(queue) {
        let dispatcher = this;
        if (this.queue != null) {
            this.queue.removeEventListener('message', dispatcher.dispatch);
        }
        this.queue = queue;
        this.queue.addEventListener('message', function(e){ dispatcher.dispatch(e)}, true);
    }

    dispatch(event) {
        let message = event.data;
        traceBusDispatch(message);
        recordBusDispatch(message);
        let name = message.name;
        if (name === 'remote') {
       //     console.log(message);
            return;
        }

     //   console.log(message);
        this.dispatcherContext.getSupport(name).accept(message);
        syncBusDispatchState(message);
    }
}
