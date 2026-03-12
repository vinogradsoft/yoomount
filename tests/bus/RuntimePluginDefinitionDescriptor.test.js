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
                capabilities: [{
                    name: "workspace-host",
                    scope: "global",
                    actions: ["open-context"]
                }]
            }
        });
    });

    it("accepts transport descriptors as the canonical runtime manifest even without legacy message maps", () => {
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

});
