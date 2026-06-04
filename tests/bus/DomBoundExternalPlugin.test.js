// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import DomBoundExternalPlugin, {
    createExternalRuntimeMessage
} from "../../src/bus/DomBoundExternalPlugin.js";
import {assignPluginInstanceId} from "../../src/bus/PluginInstanceIdentity.js";

class ProbeDomPlugin extends DomBoundExternalPlugin {

    constructor(options = {}) {
        super({
            pluginId: "ProbeDomPlugin",
            title: "Probe DOM Plugin",
            html: "<section></section>",
            instanceId: "probe-dom-plugin",
            ...options
        });
        this.calls = [];
    }

    onMount(element) {
        this.calls.push(["mount", element.id]);
        return true;
    }

    onUnmount(element) {
        this.calls.push(["unmount", element != null ? element.id : null]);
        return true;
    }

    onLayout(element) {
        this.calls.push(["layout", element != null ? element.id : null]);
        return true;
    }

    onVisible() {
        this.calls.push(["visible"]);
    }

    onHidden() {
        this.calls.push(["hidden"]);
    }

    onOwnerContextChanged(event, context) {
        this.calls.push([
            "owner-context",
            context != null && context.ownerContext != null ? context.ownerContext.tabId : null
        ]);
    }
}

describe("DomBoundExternalPlugin", () => {

    it("requires an explicit plugin id", () => {
        expect(() => new DomBoundExternalPlugin()).toThrow(
            "DomBoundExternalPlugin requires a non-empty pluginId."
        );
    });

    it("mounts only when the host element is connected and unmounts on DOM removal", () => {
        let plugin = new ProbeDomPlugin();
        let element = document.createElement("section");
        element.id = "host-a";
        let context = {
            element: element
        };

        plugin.init({}, context);
        expect(plugin.mounted).toBe(false);
        expect(plugin.calls).toEqual([]);

        document.body.append(element);
        plugin.onEventListeners({}, context);

        expect(plugin.mounted).toBe(true);
        expect(plugin.mountedElement).toBe(element);
        expect(plugin.calls).toEqual([
            ["mount", "host-a"],
            ["layout", "host-a"]
        ]);

        plugin.offEventListeners();
        expect(plugin.mounted).toBe(false);
        expect(plugin.mountedElement).toBe(null);
        expect(plugin.calls).toEqual([
            ["mount", "host-a"],
            ["layout", "host-a"],
            ["unmount", "host-a"]
        ]);

        element.remove();
    });

    it("uses visible/hidden/layout hooks without remounting a retained host", () => {
        let plugin = new ProbeDomPlugin();
        let element = document.createElement("section");
        element.id = "host-retained";
        document.body.append(element);

        plugin.onEventListeners({}, {
            element: element
        });
        plugin.calls = [];

        plugin.componentHidden(null, {
            element: element
        });
        plugin.componentVisible(null, {
            element: element
        });
        plugin.componentLayoutChanged(null, {
            element: element
        });

        expect(plugin.calls).toEqual([
            ["hidden"],
            ["visible"],
            ["layout", "host-retained"],
            ["layout", "host-retained"]
        ]);
        expect(plugin.mountedElement).toBe(element);

        element.remove();
    });

    it("remounts when the DOM root changes", () => {
        let plugin = new ProbeDomPlugin();
        let first = document.createElement("section");
        let second = document.createElement("section");
        first.id = "host-first";
        second.id = "host-second";
        document.body.append(first, second);

        plugin.onEventListeners({}, {
            element: first
        });
        plugin.calls = [];

        plugin.componentLayoutChanged(null, {
            element: second
        });

        expect(plugin.calls).toEqual([
            ["unmount", "host-first"],
            ["mount", "host-second"],
            ["layout", "host-second"]
        ]);
        expect(plugin.mountedElement).toBe(second);

        first.remove();
        second.remove();
    });

    it("sends canonical runtime envelopes through plugin sender or host context fallback", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let contextSender = {
            sendMessage: vi.fn()
        };
        let plugin = new ProbeDomPlugin();

        expect(createExternalRuntimeMessage("PROBE_READY", {
            ok: true
        })).toEqual({
            head: "job",
            body: {
                name: "PROBE_READY",
                meta: {
                    ok: true
                }
            }
        });

        plugin.updateLifecycleContext(null, {
            sendMessage: contextSender.sendMessage
        });
        expect(plugin.send("PROBE_CONTEXT", {
            value: 1
        })).toBe(true);
        expect(contextSender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "PROBE_CONTEXT",
                meta: {
                    value: 1
                }
            }
        });

        plugin.setSender(sender);
        expect(plugin.send("PROBE_SENDER", {
            value: 2
        })).toBe(true);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "PROBE_SENDER",
                meta: {
                    value: 2
                }
            }
        });
    });

    it("uses runtime-assigned instance identity in outgoing target meta", () => {
        let plugin = new ProbeDomPlugin({
            instanceId: null
        });

        expect(plugin.getInstanceId()).toBe(null);
        expect(plugin.getTargetMeta()).toEqual({
            pluginId: "ProbeDomPlugin",
            instanceId: null
        });

        assignPluginInstanceId(plugin, "runtime-assigned-probe");

        expect(plugin.getInstanceId()).toBe("runtime-assigned-probe");
        expect(plugin.getTargetMeta()).toEqual({
            pluginId: "ProbeDomPlugin",
            instanceId: "runtime-assigned-probe"
        });
        expect(plugin.createOwnerContextMeta()).toEqual({
            target: {
                pluginId: "ProbeDomPlugin",
                instanceId: "runtime-assigned-probe"
            }
        });
    });

    it("applies plugin room to constructor and subclass transport descriptors", () => {
        class RoomProbeDomPlugin extends ProbeDomPlugin {

            getTransportMessageDescriptors() {
                return this.normalizeTransportDescriptors({
                    accept: {
                        ROOM_PROBE_ACCEPT: {
                            family: "command"
                        }
                    },
                    publish: {
                        ROOM_PROBE_FACT: {
                            family: "fact"
                        }
                    },
                    subscribe: {
                        ROOM_PROBE_TOPIC: {
                            family: "event"
                        },
                        ROOM_PROBE_GLOBAL: {
                            family: "event",
                            scope: "global"
                        }
                    }
                });
            }

        }

        let plugin = new ProbeDomPlugin({
            room: "workspace.probe",
            transport: {
                accept: {
                    PROBE_ACCEPT: {
                        family: "command"
                    }
                },
                publish: {
                    PROBE_READY: {
                        family: "fact"
                    }
                },
                subscribe: {
                    PROBE_TOPIC: {
                        family: "event"
                    },
                    PROBE_GLOBAL: {
                        family: "event",
                        scope: "global"
                    }
                }
            }
        });
        let roomProbe = new RoomProbeDomPlugin({
            room: "workspace.subclass"
        });

        expect(plugin.getRuntimeRoom()).toBe("workspace.probe");
        expect(plugin.getTransportMessageDescriptors()).toEqual({
            accept: {
                PROBE_ACCEPT: {
                    family: "command",
                    room: "workspace.probe"
                }
            },
            publish: {
                PROBE_READY: {
                    family: "fact",
                    room: "workspace.probe"
                }
            },
            subscribe: {
                PROBE_TOPIC: {
                    family: "event",
                    room: "workspace.probe",
                    scope: "exact"
                },
                PROBE_GLOBAL: {
                    family: "event",
                    scope: "global"
                }
            }
        });
        expect(roomProbe.getTransportMessageDescriptors()).toEqual({
            accept: {
                ROOM_PROBE_ACCEPT: {
                    family: "command",
                    room: "workspace.subclass"
                }
            },
            publish: {
                ROOM_PROBE_FACT: {
                    family: "fact",
                    room: "workspace.subclass"
                }
            },
            subscribe: {
                ROOM_PROBE_TOPIC: {
                    family: "event",
                    room: "workspace.subclass",
                    scope: "exact"
                },
                ROOM_PROBE_GLOBAL: {
                    family: "event",
                    scope: "global"
                }
            }
        });
    });

    it("publishes facts and commands through declared transport helpers", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let plugin = new ProbeDomPlugin({
            transport: {
                publish: {
                    PROBE_READY: {
                        family: "fact",
                        room: "workspace.probe",
                        semantic: "semantic",
                        transient: true
                    },
                    PROBE_RUN: {
                        family: "command",
                        room: "workspace.probe",
                        semantic: "semantic"
                    },
                    PROBE_OWNER_READY: {
                        family: "fact",
                        room: "workspace.probe"
                    },
                    PROBE_MISMATCH: {
                        family: "command",
                        room: "workspace.probe"
                    }
                }
            }
        });

        plugin.setSender(sender);

        expect(plugin.publishFact("PROBE_READY", {
            ok: true
        })).toBe(true);
        expect(sender.sendMessage).toHaveBeenLastCalledWith({
            head: "job",
            body: {
                name: "PROBE_READY",
                meta: {
                    ok: true
                },
                family: "fact",
                room: "workspace.probe",
                semantic: "semantic",
                transient: true
            }
        });

        expect(plugin.sendCommand("PROBE_RUN", {
            target: {
                pluginId: "ProbeTarget",
                instanceId: "probe-target"
            }
        }, {
            priority: 7,
            sessionId: "session-1"
        })).toBe(true);
        expect(sender.sendMessage).toHaveBeenLastCalledWith({
            head: "job",
            body: {
                name: "PROBE_RUN",
                meta: {
                    target: {
                        pluginId: "ProbeTarget",
                        instanceId: "probe-target"
                    }
                },
                family: "command",
                room: "workspace.probe",
                semantic: "semantic",
                priority: 7,
                sessionId: "session-1"
            }
        });
        expect(plugin.createCommandMeta({
            pluginId: "ProbeTarget",
            instanceId: "probe-target"
        }, {
            value: 42
        })).toEqual({
            value: 42,
            target: {
                pluginId: "ProbeTarget",
                instanceId: "probe-target"
            }
        });
        expect(plugin.sendCommandTo({
            target: {
                pluginId: "ProbeTarget",
                instanceId: "probe-target"
            }
        }, "PROBE_RUN", {
            value: 42
        })).toBe(true);
        expect(sender.sendMessage).toHaveBeenLastCalledWith({
            head: "job",
            body: {
                name: "PROBE_RUN",
                meta: {
                    value: 42,
                    target: {
                        pluginId: "ProbeTarget",
                        instanceId: "probe-target"
                    }
                },
                family: "command",
                room: "workspace.probe",
                semantic: "semantic"
            }
        });

        plugin.ownerContextChanged(null, {
            ownerContext: {
                tabId: "markdown-readme",
                contextData: {
                    resourceUri: "dev://markdown/readme.md"
                }
            }
        });
        expect(plugin.publishOwnerContextFact("PROBE_OWNER_READY", {
            valueLength: 42
        }, {
            room: "workspace.probe"
        })).toBe(true);
        expect(sender.sendMessage).toHaveBeenLastCalledWith({
            head: "job",
            body: {
                name: "PROBE_OWNER_READY",
                meta: {
                    target: {
                        pluginId: "ProbeDomPlugin",
                        instanceId: "probe-dom-plugin"
                    },
                    contextId: "markdown-readme",
                    resourceUri: "dev://markdown/readme.md",
                    valueLength: 42
                },
                family: "fact",
                room: "workspace.probe"
            }
        });

        expect(() => plugin.publishFact("PROBE_MISMATCH")).toThrow(
            "External plugin message PROBE_MISMATCH is declared as command and cannot be sent as fact."
        );
        expect(() => plugin.sendCommand("PROBE_RUN", {
            value: true
        })).toThrow(
            "External plugin command PROBE_RUN must declare meta.target.pluginId and meta.target.instanceId."
        );
        expect(() => plugin.createCommandMeta({
            pluginId: "ProbeTarget"
        })).toThrow(
            "External plugin command target must declare pluginId and instanceId."
        );
        expect(() => plugin.createCommandMeta({
            pluginId: "ProbeTarget",
            instanceId: "probe-target"
        }, {
            target: {
                pluginId: "OtherTarget",
                instanceId: "other-target"
            }
        })).toThrow(
            "External plugin command meta target must be passed as the target argument."
        );
        expect(() => plugin.sendCommand("PROBE_UNDECLARED", {
            target: {
                pluginId: "ProbeTarget",
                instanceId: "probe-target"
            }
        })).toThrow(
            "External plugin message PROBE_UNDECLARED must be declared in publish transport descriptors before using the typed helper."
        );
        expect(() => plugin.publishFact("PROBE_UNDECLARED", {}, {
            room: "workspace.probe"
        })).toThrow(
            "External plugin message PROBE_UNDECLARED must be declared in publish transport descriptors before using the typed helper."
        );
        expect(plugin.send("PROBE_UNDECLARED", {
            manual: true
        }, {
            family: "fact",
            room: "workspace.probe"
        })).toBe(true);
        expect(sender.sendMessage).toHaveBeenLastCalledWith({
            head: "job",
            body: {
                name: "PROBE_UNDECLARED",
                meta: {
                    manual: true
                },
                family: "fact",
                room: "workspace.probe"
            }
        });
    });

    it("exposes canonical message meta helpers for command handlers", () => {
        let plugin = new ProbeDomPlugin();
        let normalizedEvent = {
            name: "PROBE_SET_VALUE",
            meta: {
                markdown: "# Readme",
                checked: false,
                empty: null
            },
            payload: {
                markdown: "# Legacy payload"
            }
        };
        let rawRuntimeEnvelope = createExternalRuntimeMessage("PROBE_SET_VALUE", {
            markdown: "# Raw envelope"
        });

        let meta = plugin.getMessageMeta(normalizedEvent);
        meta.markdown = "# Mutated";

        expect(plugin.getMessageMeta(normalizedEvent)).toEqual({
            markdown: "# Readme",
            checked: false,
            empty: null
        });
        expect(plugin.getMessageMeta(rawRuntimeEnvelope)).toEqual({
            markdown: "# Raw envelope"
        });
        expect(plugin.getMessageMeta({
            payload: {
                markdown: "# Legacy payload"
            }
        })).toEqual({});
        expect(plugin.hasMessageMetaValue(normalizedEvent, "checked")).toBe(true);
        expect(plugin.hasMessageMetaValue(normalizedEvent, "empty")).toBe(true);
        expect(plugin.hasMessageMetaValue(normalizedEvent, "missing")).toBe(false);
        expect(plugin.getMessageMetaValue(normalizedEvent, "markdown")).toBe("# Readme");
        expect(plugin.getMessageMetaValue(normalizedEvent, "checked", true)).toBe(false);
        expect(plugin.getMessageMetaValue(normalizedEvent, "empty", "fallback")).toBe(null);
        expect(plugin.getMessageMetaValue(normalizedEvent, "missing", "fallback")).toBe("fallback");
        expect(plugin.getMessageMetaValue({
            payload: {
                markdown: "# Legacy payload"
            }
        }, "markdown", "fallback")).toBe("fallback");
    });

    it("matches command target metadata against the plugin runtime identity", () => {
        let plugin = new ProbeDomPlugin();

        expect(plugin.isTargetMetaSelf({
            pluginId: "ProbeDomPlugin",
            instanceId: "probe-dom-plugin"
        })).toBe(true);
        expect(plugin.isMessageTargetedToSelf({
            meta: {
                target: {
                    pluginId: "ProbeDomPlugin",
                    instanceId: "probe-dom-plugin"
                }
            }
        })).toBe(true);
        expect(plugin.isMessageTargetedToSelf(createExternalRuntimeMessage("PROBE_SET_VALUE", {
            target: {
                pluginId: "ProbeDomPlugin",
                instanceId: "probe-dom-plugin"
            }
        }))).toBe(true);
        expect(plugin.isTargetMetaSelf({
            pluginId: "ProbeDomPlugin",
            instanceId: "other-instance"
        })).toBe(false);
        expect(plugin.isTargetMetaSelf({
            pluginId: "ProbeDomPlugin"
        })).toBe(false);
        expect(new ProbeDomPlugin({
            instanceId: null
        }).isTargetMetaSelf({
            pluginId: "ProbeDomPlugin"
        })).toBe(false);
        expect(plugin.isMessageTargetedToSelf({
            meta: {}
        })).toBe(false);
    });

    it("updates lifecycle context when owner context changes", () => {
        let plugin = new ProbeDomPlugin();

        plugin.ownerContextChanged(null, {
            ownerContext: {
                tabId: "markdown-readme"
            }
        });

        expect(plugin.context).toEqual({
            ownerContext: {
                tabId: "markdown-readme"
            }
        });
        expect(plugin.calls).toEqual([
            ["owner-context", "markdown-readme"]
        ]);
    });

    it("exposes owner context helpers for external wrapper authors", () => {
        let plugin = new ProbeDomPlugin();
        let tabApi = {
            close: vi.fn()
        };

        plugin.ownerContextChanged(null, {
            ownerContext: {
                tabId: "markdown-readme",
                descriptor: {
                    contextId: "descriptor-readme"
                },
                tabApi: tabApi,
                contextData: {
                    resourceUri: "dev://markdown/readme.md",
                    language: "markdown"
                }
            }
        });

        let ownerContext = plugin.getOwnerContext();
        let contextData = plugin.getOwnerContextData();

        contextData.resourceUri = "mutated.md";

        expect(plugin.getLifecycleContext()).toMatchObject({
            ownerContext: {
                tabId: "markdown-readme"
            }
        });
        expect(ownerContext.tabId).toBe("markdown-readme");
        expect(ownerContext.tabApi).toBe(tabApi);
        expect(plugin.getOwnerContextId()).toBe("markdown-readme");
        expect(plugin.getOwnerContextValue("resourceUri")).toBe("dev://markdown/readme.md");
        expect(plugin.getOwnerContextValue("language", "plaintext")).toBe("markdown");
        expect(plugin.getOwnerContextValue("missing", "fallback")).toBe("fallback");
        expect(plugin.getOwnerContextData()).toEqual({
            resourceUri: "dev://markdown/readme.md",
            language: "markdown"
        });

        expect(plugin.createOwnerContextMeta({
            contextId: "wrong-context",
            target: {
                pluginId: "WrongPlugin",
                instanceId: "wrong"
            },
            resourceUri: "dev://markdown/normalized.md",
            valueLength: 42
        })).toEqual({
            target: {
                pluginId: "ProbeDomPlugin",
                instanceId: "probe-dom-plugin"
            },
            contextId: "markdown-readme",
            resourceUri: "dev://markdown/normalized.md",
            language: "markdown",
            valueLength: 42
        });
    });

});
