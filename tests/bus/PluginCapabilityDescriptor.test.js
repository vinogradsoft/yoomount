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

});
