import {afterEach, describe, expect, it, vi} from "vitest";
import Bus from "../../src/bus/Bus.js";
import {BUS_RECORDER_MODES} from "../../src/bus/BusRecorder.js";
import {createJobMessage} from "../../src/bus/BusJobMessage.js";
import {
    createBusReplayPreflight,
    replayBusRecords
} from "../../src/bus/BusReplay.js";
import {
    createRuntimeJobMessage,
    DECLARE_PLUGIN_DEFINITION,
    REGISTER_PLUGIN
} from "../../src/bus/RuntimeMessageNames.js";

const RECORDER_LOG_KEY = "__TEST_DEFERRED_BUS_FLOW__";

afterEach(() => {
    vi.unstubAllGlobals();
});

function ensureDocumentGlobal() {
    if (typeof document !== "undefined") {
        if (typeof window === "undefined") {
            vi.stubGlobal("window", {});
        }
        return;
    }

    vi.stubGlobal("document", {
        baseURI: "http://localhost/"
    });
    vi.stubGlobal("window", {});
}

function waitForTimers() {
    return new Promise((resolve) => setTimeout(resolve, 0));
}

function flushQueue(bus) {
    bus.getQueueTransport().flush();
}

async function drainQueue(bus) {
    flushQueue(bus);
    await waitForTimers();
    flushQueue(bus);
}

function createScriptStub(src) {
    return {
        tagName: "SCRIPT",
        getAttribute(name) {
            return name === "src" ? src : null;
        }
    };
}

function installImmediatePluginLoadStrategy(bus, entryPoint) {
    let strategyRecord = {
        name: "test-immediate",
        requestedName: "test-immediate",
        fallback: false,
        strategy: {
            load: vi.fn((event, onLoad) => {
                let script = createScriptStub(event.meta.self.src);
                onLoad({
                    type: "load"
                }, event, script);
                return script;
            }),
            reload: vi.fn((event, onLoad) => {
                let script = createScriptStub(event.meta.self.src);
                onLoad({
                    type: "load"
                }, event, script);
                return script;
            }),
            resolve: vi.fn(() => entryPoint),
            clear: vi.fn()
        }
    };

    bus.getPluginLoader().strategySelector = {
        select: vi.fn(() => strategyRecord)
    };

    return strategyRecord;
}

function createLazyVectorToolDefinition() {
    return {
        pluginId: "LazyVectorTool",
        pluginType: "hidden",
        runtime: {
            lazyLoad: true,
            deferredEndpointAllowed: true,
            instanceId: "vectorToolA",
            room: "editor.vector.selection"
        },
        registerMeta: {
            target: {
                pluginId: "LazyVectorTool",
                instanceId: "vectorToolA"
            },
            self: {
                src: "dist/lazy-vector-tool.js",
                type: "text/javascript"
            },
            loader: {
                mode: "test-immediate"
            }
        },
        transport: {
            accept: {
                SET_WIDTH: {
                    family: "command",
                    room: "editor.vector.selection"
                }
            },
            publish: {},
            subscribe: {}
        }
    };
}

function createSetWidthMessage() {
    return createJobMessage("SET_WIDTH", {
        family: "command",
        room: "editor.vector.selection",
        meta: {
            target: {
                pluginId: "LazyVectorTool",
                instanceId: "vectorToolA"
            },
            messageId: "set-width-1",
            correlationId: "corr-vector-1",
            causationId: "menu-show-1",
            width: 120
        }
    });
}

function createReplayRecord(raw) {
    return {
        phase: "send",
        normalizedName: raw.body.name,
        family: raw.body.family,
        room: raw.body.room,
        replayable: true,
        raw: raw
    };
}

function findRecords(log, phase, name) {
    return log.filter((record) => record.phase === phase && record.normalizedName === name);
}

describe("Deferred plugin Bus flow", () => {

    it("buffers a lazy plugin command through the real bus queue and replays it after loader handoff", async () => {
        ensureDocumentGlobal();

        let bus = new Bus();
        let transportErrors = [];
        let receivedCommands = [];
        let entryPoint = {
            createPlugin: vi.fn((context) => {
                expect(context.pluginId).toBe("LazyVectorTool");
                expect(context.instanceId).toBe("vectorToolA");
                expect(context.definition.runtime.room).toBe("editor.vector.selection");
                return {
                    getName() {
                        return "LazyVectorTool";
                    },
                    getType() {
                        return "hidden";
                    },
                    getTransportHandlers() {
                        return {
                            accept: {
                                SET_WIDTH(message) {
                                    receivedCommands.push(message);
                                }
                            },
                            subscribe: {}
                        };
                    }
                };
            })
        };
        let strategyRecord = installImmediatePluginLoadStrategy(bus, entryPoint);

        bus.getQueueTransport().addEventListener("error", (event) => {
            transportErrors.push(event.error);
        });
        bus.setRecorderConfig({
            mode: BUS_RECORDER_MODES.TRACE_ALL_BUS,
            phases: ["send", "dispatch"],
            logKey: RECORDER_LOG_KEY
        });

        bus.getSender().sendMessage(createRuntimeJobMessage(
            DECLARE_PLUGIN_DEFINITION,
            createLazyVectorToolDefinition()
        ));
        flushQueue(bus);

        expect(bus.getDeferredPluginRuntime().getByInstanceId("vectorToolA")).toMatchObject({
            pluginId: "LazyVectorTool",
            instanceId: "vectorToolA",
            room: "editor.vector.selection",
            definitionState: "deferred",
            endpointState: "deferred",
            activationState: "idle",
            bufferedCount: 0
        });

        bus.getSender().sendMessage(createSetWidthMessage());
        flushQueue(bus);

        expect(bus.getDeferredPluginRuntime().getBufferedMessages({
            pluginId: "LazyVectorTool",
            instanceId: "vectorToolA"
        })).toMatchObject([{
            name: "SET_WIDTH",
            family: "command",
            room: "editor.vector.selection",
            meta: {
                target: {
                    pluginId: "LazyVectorTool",
                    instanceId: "vectorToolA"
                },
                messageId: "set-width-1",
                correlationId: "corr-vector-1",
                causationId: "menu-show-1",
                width: 120
            }
        }]);
        expect(bus.getDeferredPluginRuntime().getByInstanceId("vectorToolA")).toMatchObject({
            definitionState: "activating",
            endpointState: "handoff",
            activationState: "activating",
            activationTrigger: "SET_WIDTH",
            bufferedCount: 1
        });

        await drainQueue(bus);

        expect(strategyRecord.strategy.load).toHaveBeenCalledTimes(1);
        expect(entryPoint.createPlugin).toHaveBeenCalledTimes(1);
        expect(receivedCommands).toEqual([expect.objectContaining({
            name: "SET_WIDTH",
            family: "command",
            room: "editor.vector.selection",
            meta: {
                target: {
                    pluginId: "LazyVectorTool",
                    instanceId: "vectorToolA"
                },
                messageId: "set-width-1",
                correlationId: "corr-vector-1",
                causationId: "menu-show-1",
                width: 120
            }
        })]);
        expect(bus.getDeferredPluginRuntime().getByInstanceId("vectorToolA")).toMatchObject({
            pluginId: "LazyVectorTool",
            instanceId: "vectorToolA",
            definitionState: "active",
            endpointState: "detached",
            activationState: "active",
            activationTrigger: null,
            bufferedCount: 0,
            room: "editor.vector.selection",
            ready: true
        });

        let log = bus.getRecordReplayLog(RECORDER_LOG_KEY);
        expect(findRecords(log, "send", "SET_WIDTH")).toHaveLength(2);
        expect(findRecords(log, "dispatch", "SET_WIDTH")).toHaveLength(2);
        expect(findRecords(log, "send", "SET_WIDTH")[0].causality).toEqual({
            messageId: "set-width-1",
            target: {
                pluginId: "LazyVectorTool",
                instanceId: "vectorToolA"
            },
            correlationId: "corr-vector-1",
            causationId: "menu-show-1"
        });
        expect(findRecords(log, "send", "SET_WIDTH")[1].causality).toEqual(
            findRecords(log, "send", "SET_WIDTH")[0].causality
        );
        expect(findRecords(log, "send", REGISTER_PLUGIN)[0].causality).toMatchObject({
            target: {
                pluginId: "LazyVectorTool",
                instanceId: "vectorToolA"
            },
            correlationId: "corr-vector-1",
            causationId: "set-width-1"
        });
        expect(transportErrors).toEqual([]);
        expect(bus.getDispatchErrorLog()).toEqual([]);
    });

    it("replays owner commands through a deferred endpoint without losing the runtime target", async () => {
        ensureDocumentGlobal();

        let bus = new Bus();
        let transportErrors = [];
        let receivedCommands = [];
        let entryPoint = {
            createPlugin: vi.fn((context) => {
                expect(context.pluginId).toBe("LazyVectorTool");
                expect(context.instanceId).toBe("vectorToolA");
                expect(context.definition.runtime.room).toBe("editor.vector.selection");
                return {
                    getName() {
                        return "LazyVectorTool";
                    },
                    getType() {
                        return "hidden";
                    },
                    getTransportHandlers() {
                        return {
                            accept: {
                                SET_WIDTH(message) {
                                    receivedCommands.push(message);
                                }
                            },
                            subscribe: {}
                        };
                    }
                };
            })
        };
        let strategyRecord = installImmediatePluginLoadStrategy(bus, entryPoint);
        let replayOptions = {
            allow: ["SET_WIDTH"],
            allowRooms: ["editor.vector"],
            delayMs: 0
        };
        let records = [
            createReplayRecord(createSetWidthMessage()),
            createReplayRecord(createJobMessage("SET_WIDTH", {
                family: "command",
                room: "editor.markdown.selection",
                meta: {
                    target: {
                        pluginId: "LazyMarkdownTool",
                        instanceId: "markdownToolA"
                    },
                    messageId: "markdown-width-1",
                    correlationId: "corr-markdown-1",
                    width: 80
                }
            }))
        ];

        bus.getQueueTransport().addEventListener("error", (event) => {
            transportErrors.push(event.error);
        });
        bus.getSender().sendMessage(createRuntimeJobMessage(
            DECLARE_PLUGIN_DEFINITION,
            createLazyVectorToolDefinition()
        ));
        flushQueue(bus);

        let preflight = createBusReplayPreflight(bus, records, replayOptions);

        expect(preflight).toMatchObject({
            ok: true,
            replayableCount: 1,
            skipped: [{
                index: 1,
                normalizedName: "SET_WIDTH",
                family: "command",
                room: "editor.markdown.selection",
                reason: "not-allowlisted",
                filterDecision: {
                    reason: "room-not-allowed"
                }
            }]
        });
        expect(preflight.routeDiagnostics).toEqual([
            expect.objectContaining({
                normalizedName: "SET_WIDTH",
                family: "command",
                room: "editor.vector.selection",
                routeSummary: expect.objectContaining({
                    routeFound: true,
                    routeType: "owner",
                    fallbackUsed: false,
                    recipientCount: 1,
                    owner: {
                        pluginId: "LazyVectorTool",
                        instanceId: "vectorToolA"
                    }
                })
            })
        ]);

        let replay = await replayBusRecords(bus, records, replayOptions);

        expect(replay).toMatchObject({
            ok: true,
            replayedCount: 1,
            replayedNames: ["SET_WIDTH"]
        });
        expect(bus.getDeferredPluginRuntime().getByInstanceId("vectorToolA")).toMatchObject({
            pluginId: "LazyVectorTool",
            instanceId: "vectorToolA",
            room: "editor.vector.selection",
            definitionState: "deferred",
            endpointState: "deferred",
            activationState: "idle"
        });

        await drainQueue(bus);

        expect(strategyRecord.strategy.load).toHaveBeenCalledTimes(1);
        expect(entryPoint.createPlugin).toHaveBeenCalledTimes(1);
        expect(receivedCommands).toEqual([expect.objectContaining({
            name: "SET_WIDTH",
            family: "command",
            room: "editor.vector.selection",
            meta: {
                target: {
                    pluginId: "LazyVectorTool",
                    instanceId: "vectorToolA"
                },
                messageId: "set-width-1",
                correlationId: "corr-vector-1",
                causationId: "menu-show-1",
                width: 120
            }
        })]);
        expect(bus.getDeferredPluginRuntime().getByInstanceId("vectorToolA")).toMatchObject({
            definitionState: "active",
            endpointState: "detached",
            activationState: "active",
            bufferedCount: 0,
            ready: true
        });
        expect(transportErrors).toEqual([]);
        expect(bus.getDispatchErrorLog()).toEqual([]);
    });

});
