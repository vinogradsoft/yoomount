import {describe, expect, it, vi} from "vitest";
import LocalAsyncQueueTransport from "../../src/bus/LocalAsyncQueueTransport.js";
import WorkerQueueTransport from "../../src/bus/WorkerQueueTransport.js";
import createQueueTransport from "../../src/bus/QueueTransportFactory.js";

describe("QueueTransportFactory", () => {

    it("creates a local async transport by default", () => {
        let transport = createQueueTransport();

        expect(transport).toBeInstanceOf(LocalAsyncQueueTransport);
    });

    it("creates a worker queue transport from worker config", () => {
        let worker = {
            postMessage: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            terminate: vi.fn()
        };
        let transport = createQueueTransport({
            type: "worker",
            url: "/queue.js"
        }, {
            workerFactory: () => worker
        });

        expect(transport).toBeInstanceOf(WorkerQueueTransport);
        transport.postMessage({
            name: "PING"
        });
        expect(worker.postMessage).toHaveBeenCalledWith({
            name: "PING"
        });
    });

    it("returns a provided transport instance unchanged", () => {
        let transport = {
            postMessage: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn()
        };

        expect(createQueueTransport(transport)).toBe(transport);
    });

});
