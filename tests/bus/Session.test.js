import {describe, expect, it, vi} from "vitest";
import Session from "../../src/bus/Session.js";

describe("Session", () => {

    it("tracks repeated plugin tasks by runtime target", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let session = new Session("session-1", sender);

        session.addTask({
            name: "REGISTER_PLUGIN",
            meta: {
                target: {
                    pluginId: "LazyPanel",
                    instanceId: "leftPanel"
                }
            }
        });
        session.addTask({
            name: "REGISTER_PLUGIN",
            meta: {
                target: {
                    pluginId: "LazyPanel",
                    instanceId: "rightPanel"
                }
            }
        });
        session.final();

        session.activity({
            name: "REGISTER_COMPLETE",
            meta: {
                target: {
                    pluginId: "LazyPanel",
                    instanceId: "leftPanel"
                }
            }
        });
        expect(sender.sendMessage).toHaveBeenCalledTimes(1);

        session.activity({
            name: "REGISTER_COMPLETE",
            meta: {
                target: {
                    pluginId: "LazyPanel",
                    instanceId: "rightPanel"
                }
            }
        });

        expect(sender.sendMessage).toHaveBeenCalledTimes(2);
        expect(sender.sendMessage.mock.calls[1][0]).toEqual({
            head: "job",
            body: {
                name: "SESSION_END",
                family: "runtime",
                room: "platform.lifecycle",
                meta: {
                    sessionId: "session-1",
                    history: [{
                        pluginId: "LazyPanel",
                        target: {
                            pluginId: "LazyPanel",
                            instanceId: "leftPanel"
                        },
                        activity: "REGISTER_COMPLETE"
                    }, {
                        pluginId: "LazyPanel",
                        target: {
                            pluginId: "LazyPanel",
                            instanceId: "rightPanel"
                        },
                        activity: "REGISTER_COMPLETE"
                    }]
                },
                priority: 1
            }
        });
    });

});
