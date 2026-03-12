import {describe, expect, it, vi} from "vitest";
import LocalAsyncQueueTransport from "../../src/bus/LocalAsyncQueueTransport.js";

describe("LocalAsyncQueueTransport", () => {

    it("delivers posted messages asynchronously to message listeners", async () => {
        let transport = new LocalAsyncQueueTransport();
        let listener = vi.fn();

        transport.addEventListener("message", listener);
        transport.postMessage({
            name: "PING"
        });

        expect(listener).not.toHaveBeenCalled();

        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(listener).toHaveBeenCalledTimes(1);
        expect(listener.mock.calls[0][0]).toEqual({
            data: {
                name: "PING"
            }
        });
    });

});
