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

    it("normalizes job envelopes like the worker queue transport", async () => {
        let transport = new LocalAsyncQueueTransport();
        let listener = vi.fn();
        let envelope = {
            head: "job",
            body: {
                name: "PING",
                family: "command",
                meta: {
                    id: "ping-1"
                }
            }
        };

        transport.addEventListener("message", listener);
        transport.postMessage(envelope);

        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(listener).toHaveBeenCalledTimes(1);
        expect(listener.mock.calls[0][0]).toEqual({
            data: {
                name: "PING",
                family: "command",
                meta: {
                    id: "ping-1"
                }
            }
        });
        expect(envelope.body).toEqual({
            name: "PING",
            family: "command",
            meta: {
                id: "ping-1"
            }
        });
    });

    it("continues flushing after listener errors and emits transport error events", async () => {
        let transport = new LocalAsyncQueueTransport();
        let received = [];
        let errors = [];

        transport.addEventListener("message", (event) => {
            received.push(event.data.name);
            if (event.data.name === "BAD") {
                throw new Error("listener failed");
            }
        });
        transport.addEventListener("error", (event) => {
            errors.push({
                message: event.error.message,
                data: event.data
            });
        });

        transport.postMessage({
            name: "BAD"
        });
        transport.postMessage({
            name: "NEXT"
        });

        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(received).toEqual(["BAD", "NEXT"]);
        expect(errors).toEqual([{
            message: "listener failed",
            data: {
                name: "BAD"
            }
        }]);
    });

    it("continues dispatching to sibling listeners when one listener fails", async () => {
        let transport = new LocalAsyncQueueTransport();
        let failing = vi.fn(() => {
            throw new Error("boom");
        });
        let sibling = vi.fn();
        let errors = [];

        transport.addEventListener("message", failing);
        transport.addEventListener("message", sibling);
        transport.addEventListener("error", (event) => {
            errors.push(event.error.message);
        });

        transport.postMessage({
            name: "PING"
        });

        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(failing).toHaveBeenCalledTimes(1);
        expect(sibling).toHaveBeenCalledTimes(1);
        expect(sibling.mock.calls[0][0]).toEqual({
            data: {
                name: "PING"
            }
        });
        expect(errors).toEqual(["boom"]);
    });

});
