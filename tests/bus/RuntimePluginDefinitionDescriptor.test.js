import {describe, expect, it} from "vitest";
import {createRuntimePluginDefinitionDescriptor} from "../../src/bus/RuntimePluginDefinitionDescriptor.js";

describe("RuntimePluginDefinitionDescriptor", () => {

    it("builds a definition descriptor for runtime-registered component plugins", () => {
        let descriptor = createRuntimePluginDefinitionDescriptor({
            getName() {
                return "TabbedPane";
            },
            getType() {
                return "system";
            },
            getTransportMessageDescriptors() {
                return {
                    accept: {
                        OPEN: {
                            family: "command",
                            room: "workspace.host"
                        }
                    },
                    publish: {
                        OPENED: {
                            family: "fact",
                            room: "workspace.host"
                        }
                    },
                    subscribe: {
                        REGISTER_COMPLETE: {
                            family: "runtime",
                            room: "platform.lifecycle"
                        }
                    }
                };
            },
            getCapabilityDeclarations() {
                return [{
                    name: "workspace-host",
                    scope: "global",
                    actions: ["open-context"]
                }];
            }
        });

        expect(descriptor).toMatchObject({
            pluginId: "TabbedPane",
            pluginType: "system",
            runtime: {
                lazyLoad: false,
                deferredEndpointAllowed: false
            },
            transport: {
                accept: {
                    OPEN: {
                        family: "command",
                        room: "workspace.host",
                        deferredPolicy: "buffer"
                    }
                },
                publish: {
                    OPENED: {
                        family: "fact",
                        room: "workspace.host"
                    }
                },
                subscribe: {
                    REGISTER_COMPLETE: {
                        family: "runtime",
                        room: "platform.lifecycle"
                    }
                }
            },
            manifest: {
                runtime: {
                    singleton: false
                },
                capabilities: [{
                    name: "workspace-host",
                    scope: "global",
                    actions: ["open-context"]
                }]
            }
        });
        expect(descriptor.manifest).not.toHaveProperty("replay");
    });

    it("accepts transport descriptors as the canonical runtime manifest", () => {
        let descriptor = createRuntimePluginDefinitionDescriptor({
            getName() {
                return "PlanningPlugin";
            },
            getType() {
                return "hidden";
            },
            getTransportMessageDescriptors() {
                return {
                    accept: {
                        PLANNING_BUILD_REQUEST: {
                            family: "request",
                            room: "automation.planning"
                        }
                    },
                    publish: {
                        PLANNING_REQUEST_BUILT: {
                            family: "fact",
                            room: "automation.planning"
                        }
                    },
                    subscribe: {}
                };
            }
        });

        expect(descriptor.transport).toEqual({
            accept: {
                PLANNING_BUILD_REQUEST: {
                    family: "request",
                    room: "automation.planning",
                    deferredPolicy: "buffer"
                }
            },
            publish: {
                PLANNING_REQUEST_BUILT: {
                    family: "fact",
                    room: "automation.planning"
                }
            },
            subscribe: {}
        });
    });

    it("uses getPluginId as the canonical definition id when getName is an instance name", () => {
        let descriptor = createRuntimePluginDefinitionDescriptor({
            getPluginId() {
                return "TabbedPane";
            },
            getName() {
                return "inspectorTabs";
            },
            getType() {
                return "system";
            },
            getTransportMessageDescriptors() {
                return {
                    accept: {},
                    publish: {},
                    subscribe: {}
                };
            },
            getCapabilityDeclarations() {
                return [{
                    name: "workspace-host",
                    scope: "global",
                    room: "workspace.inspector.tabs",
                    actions: ["open-context"]
                }];
            }
        });

        expect(descriptor).toMatchObject({
            pluginId: "TabbedPane",
            pluginType: "system",
            manifest: {
                identity: {
                    id: "TabbedPane"
                },
                capabilities: [{
                    name: "workspace-host",
                    scope: "global",
                    room: "workspace.inspector.tabs",
                    actions: ["open-context"]
                }]
            }
        });
    });

    it("builds an empty transport definition for quiet component plugins", () => {
        let descriptor = createRuntimePluginDefinitionDescriptor({
            getPluginId() {
                return "TopBar";
            },
            getName() {
                return "topBar";
            },
            getType() {
                return "system";
            },
            getRuntimeInstanceName() {
                return "topBar";
            },
            getRuntimeRoom() {
                return "platform.chrome";
            }
        });

        expect(descriptor).toMatchObject({
            pluginId: "TopBar",
            pluginType: "system",
            runtime: {
                instanceName: "topBar",
                room: "platform.chrome"
            },
            transport: {
                accept: {},
                publish: {},
                subscribe: {}
            },
            registerMeta: {
                target: {
                    pluginId: "TopBar",
                    instanceId: "topBar"
                },
                self: null
            },
            manifest: {
                identity: {
                    id: "TopBar"
                },
                capabilities: []
            }
        });
    });

});
