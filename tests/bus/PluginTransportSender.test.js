import {describe, expect, it} from "vitest";
import PluginTransportSender from "../../src/bus/PluginTransportSender.js";

describe("PluginTransportSender", () => {

    it("copies semantic policy hints from publish descriptors", () => {
        let sent = [];
        let sender = {
            sendMessage(message) {
                sent.push(message);
            }
        };
        let transportSender = new PluginTransportSender(sender, {
            TAB_HOVER: {
                family: "event",
                room: "workspace.tabs",
                semantic: "transient",
                transient: true
            }
        });

        transportSender.sendMessage({
            head: "job",
            body: {
                name: "TAB_HOVER",
                meta: {}
            }
        });

        expect(sent).toEqual([{
            head: "job",
            body: {
                name: "TAB_HOVER",
                family: "event",
                room: "workspace.tabs",
                semantic: "transient",
                transient: true,
                meta: {}
            }
        }]);
    });

});

