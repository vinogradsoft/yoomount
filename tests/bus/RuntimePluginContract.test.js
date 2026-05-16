import {describe, expect, it} from "vitest";
import {
    normalizeRuntimeCapabilityDeclarations,
    normalizeRuntimeTransportDescriptors
} from "../../src/bus/RuntimePluginContract.js";

describe("RuntimePluginContract", () => {

    it("defaults component transport descriptors to the runtime room", () => {
        expect(normalizeRuntimeTransportDescriptors({
            accept: {
                LOCAL_COMMAND: {
                    family: "command"
                }
            },
            publish: {
                LOCAL_CHANGED: {
                    family: "event"
                }
            },
            subscribe: {
                LOCAL_FACT: {
                    family: "event"
                }
            }
        }, {
            room: "editor.selection"
        })).toEqual({
            accept: {
                LOCAL_COMMAND: {
                    family: "command",
                    room: "editor.selection"
                }
            },
            publish: {
                LOCAL_CHANGED: {
                    family: "event",
                    room: "editor.selection"
                }
            },
            subscribe: {
                LOCAL_FACT: {
                    family: "event",
                    room: "editor.selection",
                    scope: "exact"
                }
            }
        });
    });

    it("keeps explicit rooms and supports explicit global scope", () => {
        expect(normalizeRuntimeTransportDescriptors({
            subscribe: {
                SIBLING_FACT: {
                    family: "event",
                    room: "editor.sibling",
                    scope: "exact"
                },
                GLOBAL_FACT: {
                    family: "event",
                    scope: "global"
                },
                UNSCOPED_FACT: {
                    family: "event",
                    room: null
                }
            }
        }, {
            room: "editor.selection"
        })).toEqual({
            accept: {},
            publish: {},
            subscribe: {
                SIBLING_FACT: {
                    family: "event",
                    room: "editor.sibling",
                    scope: "exact"
                },
                GLOBAL_FACT: {
                    family: "event",
                    scope: "global"
                },
                UNSCOPED_FACT: {
                    family: "event",
                    scope: "exact"
                }
            }
        });
    });

    it("defaults capability declarations to the runtime room unless scope is global", () => {
        expect(normalizeRuntimeCapabilityDeclarations([
            {
                name: "selection-property",
                scope: "room"
            },
            {
                name: "global-command-registry",
                scope: "global"
            },
            {
                name: "workspace-host",
                scope: "global",
                room: "workspace.host"
            }
        ], {
            room: "editor.selection"
        })).toEqual([
            {
                name: "selection-property",
                scope: "room",
                room: "editor.selection"
            },
            {
                name: "global-command-registry",
                scope: "global"
            },
            {
                name: "workspace-host",
                scope: "global",
                room: "workspace.host"
            }
        ]);
    });

});
