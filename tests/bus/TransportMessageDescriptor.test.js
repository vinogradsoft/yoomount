import {describe, expect, it} from "vitest";
import {
    normalizeTransportMessageDescriptors
} from "../../src/bus/TransportMessageDescriptor.js";

describe("TransportMessageDescriptor", () => {

    it("keeps routing rooms as plain room paths with explicit scope", () => {
        expect(normalizeTransportMessageDescriptors({
            TOPIC_CHANGED: {
                family: "event",
                room: "workspace.document",
                scope: "branch"
            }
        })).toEqual({
            TOPIC_CHANGED: {
                family: "event",
                room: "workspace.document",
                scope: "branch"
            }
        });
    });

    it("rejects room-match rules in transport descriptors", () => {
        expect(() => normalizeTransportMessageDescriptors({
            TOPIC_CHANGED: {
                family: "event",
                room: "workspace.document/**",
                scope: "branch"
            }
        })).toThrow("Transport message TOPIC_CHANGED.room must be a plain room path");

        expect(() => normalizeTransportMessageDescriptors({
            TOPIC_CHANGED: {
                family: "event",
                room: "=workspace.document"
            }
        })).toThrow("room match rules belong to replay filters/remap policy");

        expect(() => normalizeTransportMessageDescriptors({
            TOPIC_CHANGED: {
                family: "event",
                room: "workspace.document/*"
            }
        })).toThrow("Use scope \"branch\" for branch subscriptions");
    });

});
