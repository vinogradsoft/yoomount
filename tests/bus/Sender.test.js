import {describe, expect, it} from "vitest";
import BusDispatcher from "../../src/bus/BusDispatcher.js";
import BusRouter from "../../src/bus/BusRouter.js";
import {resolveBusMessageCausality} from "../../src/bus/BusMessageCausality.js";
import Sender from "../../src/bus/Sender.js";

class CaptureTransport {

    constructor() {
        this.listeners = new Set();
        this.messages = [];
    }

    postMessage(message) {
        this.messages.push(message);
    }

    addEventListener(type, listener) {
        if (type === "message") {
            this.listeners.add(listener);
        }
    }

    removeEventListener(type, listener) {
        if (type === "message") {
            this.listeners.delete(listener);
        }
    }

    emit(message) {
        for (let listener of this.listeners) {
            listener({
                data: message
            });
        }
    }

}

function createDefinition({
    accept = {},
    publish = {}
} = {}) {
    return {
        transport: {
            accept,
            publish,
            subscribe: {}
        }
    };
}

function createTraceBus() {
    let counter = 0;
    let stack = [];
    return {
        createBusMessageId() {
            counter++;
            return "bus-msg-" + counter;
        },
        getCurrentBusMessageCausality() {
            return stack.length > 0 ? stack[stack.length - 1] : null;
        },
        pushCurrentBusMessageCausality(message) {
            stack.push(resolveBusMessageCausality(message));
            return () => stack.pop();
        }
    };
}

describe("Sender", () => {

    it("adds semantic trace ids to outgoing job envelopes without mutating the input", () => {
        let transport = new CaptureTransport();
        let sender = new Sender(transport, {
            bus: {
                createBusMessageId() {
                    return "msg-auto-1";
                },
                getCurrentBusMessageCausality() {
                    return null;
                }
            }
        });
        let message = {
            head: "job",
            body: {
                name: "ROOT_COMMAND",
                meta: {
                    payload: true
                }
            }
        };

        sender.sendMessage(message);

        expect(message.body.meta.messageId).toBeUndefined();
        expect(transport.messages).toEqual([{
            head: "job",
            body: {
                name: "ROOT_COMMAND",
                meta: {
                    payload: true,
                    messageId: "msg-auto-1",
                    correlationId: "msg-auto-1"
                }
            }
        }]);
    });

    it("inherits causality from the currently dispatched semantic message", () => {
        let transport = new CaptureTransport();
        let bus = createTraceBus();
        let router = new BusRouter();
        let dispatcher = new BusDispatcher({bus});
        let sender = new Sender(transport, {bus});
        let receivedParent = null;
        let parent = {
            sender: null,
            getPluginId() {
                return "ParentPlugin";
            },
            getInstanceId() {
                return "parentPlugin";
            },
            setSender(sender) {
                this.sender = sender;
            },
            getDefinitionDescriptor() {
                return createDefinition({
                    accept: {
                        PARENT_COMMAND: {
                            family: "command",
                            room: "workspace.trace"
                        }
                    },
                    publish: {
                        CHILD_FACT: {
                            family: "fact",
                            room: "workspace.trace"
                        }
                    }
                });
            },
            getTransportHandlers() {
                return {
                    accept: {
                        PARENT_COMMAND(message) {
                            receivedParent = message;
                            this.sender.sendMessage({
                                head: "job",
                                body: {
                                    name: "CHILD_FACT",
                                    meta: {
                                        child: true
                                    }
                                }
                            });
                        }
                    },
                    subscribe: {}
                };
            }
        };

        router.setSender(sender);
        router.registerPlugin(parent);
        dispatcher.setRouter(router);
        dispatcher.handleQueueMessage({
            data: {
                name: "PARENT_COMMAND",
                family: "command",
                room: "workspace.trace",
                meta: {
                    messageId: "msg-parent",
                    correlationId: "corr-parent"
                }
            }
        });

        expect(receivedParent.meta.messageId).toBe("msg-parent");
        expect(transport.messages).toEqual([{
            head: "job",
            body: {
                name: "CHILD_FACT",
                meta: {
                    child: true,
                    source: {
                        pluginId: "ParentPlugin",
                        instanceId: "parentPlugin"
                    },
                    messageId: "bus-msg-1",
                    correlationId: "corr-parent",
                    causationId: "msg-parent"
                },
                family: "fact",
                room: "workspace.trace"
            }
        }]);
        expect(bus.getCurrentBusMessageCausality()).toBe(null);
    });

});
