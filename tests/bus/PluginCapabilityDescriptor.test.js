import {describe, expect, it} from "vitest";
import {
    resolveDeclaredCapabilities,
    resolveOptionalCapabilities,
    resolveRequiredCapabilities
} from "../../src/bus/PluginCapabilityDescriptor.js";

describe("PluginCapabilityDescriptor", () => {

    it("resolves declared manifest capabilities into a stable normalized shape", () => {
        let definition = {
            manifest: {
                capabilities: [{
                    name: "workspace-host",
                    scope: "global",
                    actions: ["open-context", "select-context"],
                    room: "workspace.host"
                }, {
                    name: "",
                    scope: "global",
                    actions: ["broken"]
                }]
            }
        };

        expect(resolveDeclaredCapabilities(definition)).toEqual([{
            name: "workspace-host",
            scope: "global",
            actions: ["open-context", "select-context"],
            room: "workspace.host"
        }]);
    });

    it("defaults declared capability rooms from runtime room unless scope is global", () => {
        let definition = {
            runtime: {
                room: "workspace.left.panel"
            },
            manifest: {
                runtime: {
                    room: "catalog.default.panel"
                },
                capabilities: [{
                    name: "style-control",
                    scope: "room",
                    actions: ["set-color"]
                }, {
                    name: "theme-registry",
                    scope: "global",
                    actions: ["read-theme"]
                }, {
                    name: "workspace-host",
                    scope: "global",
                    actions: ["open-context"],
                    room: "workspace.host"
                }]
            }
        };

        expect(resolveDeclaredCapabilities(definition)).toEqual([{
            name: "style-control",
            scope: "room",
            actions: ["set-color"],
            room: "workspace.left.panel"
        }, {
            name: "theme-registry",
            scope: "global",
            actions: ["read-theme"]
        }, {
            name: "workspace-host",
            scope: "global",
            actions: ["open-context"],
            room: "workspace.host"
        }]);
    });

    it("resolves required and optional capability refs from manifest requires", () => {
        let definition = {
            manifest: {
                requires: {
                    capabilities: [{
                        name: "menu-provider",
                        scope: "global"
                    }],
                    optionalCapabilities: [{
                        name: "preview-provider",
                        scope: "workspace"
                    }]
                }
            }
        };

        expect(resolveRequiredCapabilities(definition)).toEqual([{
            name: "menu-provider",
            scope: "global"
        }]);
        expect(resolveOptionalCapabilities(definition)).toEqual([{
            name: "preview-provider",
            scope: "workspace"
        }]);
    });

    it("defaults required and optional capability rooms from runtime room unless scope is global", () => {
        let definition = {
            runtime: {
                room: "workspace.right.panel"
            },
            manifest: {
                runtime: {
                    room: "catalog.default.panel"
                },
                requires: {
                    capabilities: [{
                        name: "style-control",
                        scope: "room"
                    }, {
                        name: "theme-registry",
                        scope: "global"
                    }, {
                        name: "workspace-host",
                        scope: "global",
                        room: "workspace.host"
                    }],
                    optionalCapabilities: [{
                        name: "preview-provider",
                        scope: "room"
                    }]
                }
            }
        };

        expect(resolveRequiredCapabilities(definition)).toEqual([{
            name: "style-control",
            scope: "room",
            room: "workspace.right.panel"
        }, {
            name: "theme-registry",
            scope: "global"
        }, {
            name: "workspace-host",
            scope: "global",
            room: "workspace.host"
        }]);
        expect(resolveOptionalCapabilities(definition)).toEqual([{
            name: "preview-provider",
            scope: "room",
            room: "workspace.right.panel"
        }]);
    });

});
