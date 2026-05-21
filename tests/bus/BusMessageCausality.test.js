import {describe, expect, it} from "vitest";
import {
    createBusMessageCausalityKey,
    resolveBusMessageCausality
} from "../../src/bus/BusMessageCausality.js";

describe("BusMessageCausality", () => {

    it("resolves semantic causality from envelope meta", () => {
        let envelope = {
            head: "job",
            body: {
                name: "PATCH_SELECTION",
                family: "command",
                room: "editor.vector.selection",
                meta: {
                    messageId: "msg-1",
                    source: {
                        pluginId: "WidthPanel",
                        instanceId: "widthPanel"
                    },
                    target: {
                        pluginId: "VectorEditor",
                        instanceId: "vectorEditor"
                    },
                    correlationId: "corr-1",
                    causationId: "click-1"
                }
            }
        };

        expect(resolveBusMessageCausality(envelope)).toEqual({
            source: {
                instanceId: "widthPanel",
                pluginId: "WidthPanel"
            },
            target: {
                instanceId: "vectorEditor",
                pluginId: "VectorEditor"
            },
            messageId: "msg-1",
            correlationId: "corr-1",
            causationId: "click-1"
        });
        expect(createBusMessageCausalityKey(envelope)).toBe(JSON.stringify({
            causality: {
                causationId: "click-1",
                correlationId: "corr-1",
                messageId: "msg-1",
                source: {
                    instanceId: "widthPanel",
                    pluginId: "WidthPanel"
                },
                target: {
                    instanceId: "vectorEditor",
                    pluginId: "VectorEditor"
                }
            },
            family: "command",
            name: "PATCH_SELECTION",
            room: "editor.vector.selection"
        }));
    });

    it("resolves semantic causality from dispatch message meta", () => {
        expect(resolveBusMessageCausality({
            name: "SELECTION_CHANGED",
            family: "fact",
            room: "editor.vector.selection",
            meta: {
                source: "vectorEditor",
                correlationId: "corr-2"
            }
        })).toEqual({
            source: "vectorEditor",
            correlationId: "corr-2"
        });
    });

    it("returns null when no causality metadata exists", () => {
        expect(resolveBusMessageCausality({
            name: "NO_TRACE",
            meta: {
                payload: true
            }
        })).toBe(null);
        expect(createBusMessageCausalityKey({
            name: "NO_TRACE"
        })).toBe(null);
    });

});
