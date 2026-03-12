import {describe, expect, it, vi} from "vitest";
import WorkerQueueTransport from "../../src/bus/WorkerQueueTransport.js";

describe("WorkerQueueTransport", () => {

    it("creates the worker lazily and delegates transport methods", () => {
        let worker = {
            postMessage: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            terminate: vi.fn()
        };
        let workerFactory = vi.fn(() => worker);
        let transport = new WorkerQueueTransport({
            workerUrl: "/queue.js",
            workerFactory: workerFactory
        });
        let listener = vi.fn();

        transport.addEventListener("message", listener, true);
        transport.postMessage({
            name: "PING"
        });
        transport.removeEventListener("message", listener, true);
        transport.dispose();

        expect(workerFactory).toHaveBeenCalledWith("/queue.js");
        expect(worker.addEventListener).toHaveBeenCalledWith("message", listener, true);
        expect(worker.postMessage).toHaveBeenCalledWith({
            name: "PING"
        });
        expect(worker.removeEventListener).toHaveBeenCalledWith("message", listener, true);
        expect(worker.terminate).toHaveBeenCalledTimes(1);
    });

});
