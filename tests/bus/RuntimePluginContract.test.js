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
                    room: "editor.selection"
                }
            }
        });
    });

    it("keeps explicit rooms and supports explicit global scope", () => {
        expect(normalizeRuntimeTransportDescriptors({
            subscribe: {
                SIBLING_FACT: {
                    family: "event",
                    room: "editor.sibling"
                },
                GLOBAL_FACT: {
                    family: "event",
                    scope: "global"
                },
                LEGACY_GLOBAL_FACT: {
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
                    room: "editor.sibling"
                },
                GLOBAL_FACT: {
                    family: "event",
                    scope: "global"
                },
                LEGACY_GLOBAL_FACT: {
                    family: "event"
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
            }
        ]);
    });

});
