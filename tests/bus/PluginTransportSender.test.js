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

    it("adds canonical runtime source and rejects conflicting explicit source", () => {
        let sent = [];
        let source = {
            pluginId: "SourceTool",
            instanceId: "sourceTool"
        };
        let sender = {
            sendMessage(message) {
                sent.push(message);
            }
        };
        let transportSender = new PluginTransportSender(sender, {}, {
            source: source
        });

        transportSender.sendMessage({
            head: "job",
            body: {
                name: "SOURCE_EVENT",
                meta: {
                    payload: true
                }
            }
        });
        transportSender.sendMessage({
            head: "job",
            body: {
                name: "SOURCE_EVENT",
                meta: {
                    source: {
                        pluginId: "SourceTool",
                        instanceId: "sourceTool",
                        extra: "ignored"
                    }
                }
            }
        });

        expect(sent).toEqual([{
            head: "job",
            body: {
                name: "SOURCE_EVENT",
                meta: {
                    payload: true,
                    source: source
                }
            }
        }, {
            head: "job",
            body: {
                name: "SOURCE_EVENT",
                meta: {
                    source: source
                }
            }
        }]);
        expect(() => transportSender.sendMessage({
            head: "job",
            body: {
                name: "SOURCE_EVENT",
                meta: {
                    source: {
                        pluginId: "OtherTool",
                        instanceId: "otherTool"
                    }
                }
            }
        })).toThrow("Plugin transport message source must match runtime source");
        expect(sent).toHaveLength(2);
    });

    it("can forward a raw replay message without runtime source enrichment", () => {
        let sent = [];
        let sender = {
            sendMessage(message) {
                sent.push(message);
            }
        };
        let transportSender = new PluginTransportSender(sender, {}, {
            source: {
                pluginId: "DeferredPluginRuntime",
                instanceId: "DeferredPluginRuntime#1"
            }
        });
        let message = {
            head: "job",
            body: {
                name: "SET_WIDTH",
                family: "command",
                meta: {
                    target: {
                        pluginId: "LazyVectorTool",
                        instanceId: "vectorToolA"
                    },
                    messageId: "set-width-1"
                }
            }
        };

        transportSender.sendRawMessage(message);

        expect(sent).toEqual([message]);
    });

});
