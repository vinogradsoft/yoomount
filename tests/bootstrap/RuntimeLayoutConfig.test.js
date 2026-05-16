import {describe, expect, it} from "vitest";
import {
    createFrameEnvironmentDefinition,
    normalizeRuntimeLayoutConfig
} from "../../src/bootstrap/RuntimeLayoutConfig.js";

describe("RuntimeLayoutConfig", () => {

    it("normalizes layout children through the component node contract", () => {
        let jsonObject = {
            plugins: {
                assembly: [{
                    pluginId: "AssemblyOnlyPanel",
                    presentation: {
                        placementArea: "right"
                    }
                }]
            },
            layout: {
                children: [{
                    component: "TabbedPane",
                    role: "center",
                    space: "legacy-center",
                    runtime: {
                        pluginId: "WorkspaceTabs",
                        instanceName: "workspaceTabs",
                        room: "workspace.host"
                    }
                }]
            }
        };

        expect(normalizeRuntimeLayoutConfig(jsonObject).children).toEqual([{
            component: "TabbedPane",
            role: "center",
            runtime: {
                pluginId: "WorkspaceTabs",
                instanceName: "workspaceTabs",
                room: "workspace.host"
            }
        }]);
        expect(createFrameEnvironmentDefinition(jsonObject).children).toEqual([{
            component: "TabbedPane",
            role: "center",
            runtime: {
                pluginId: "WorkspaceTabs",
                instanceName: "workspaceTabs",
                room: "workspace.host"
            }
        }]);
    });

    it("rejects non-array children in canonical and legacy layout inputs", () => {
        expect(() => normalizeRuntimeLayoutConfig({
            layout: {
                children: {}
            }
        })).toThrow("layout.children must be an array");

        expect(() => createFrameEnvironmentDefinition({
            children: {}
        })).toThrow("definition.children must be an array");
    });

});
