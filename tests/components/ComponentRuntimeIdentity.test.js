import {describe, expect, it} from "vitest";
import Component from "../../src/components/Component.js";

describe("Component runtime identity", () => {

    it("uses canonical instanceId in direct runtime contracts", () => {
        let component = new Component();

        component.setRuntimeContract({
            pluginId: "InspectorPane",
            instanceId: "rightInspectorPane",
            room: "workspace.inspector"
        });

        expect(component.getRuntimeIdentity()).toEqual({
            pluginId: "InspectorPane",
            instanceId: "rightInspectorPane",
            room: "workspace.inspector"
        });
        expect(component.toConfig()).toMatchObject({
            runtime: {
                pluginId: "InspectorPane",
                instanceId: "rightInspectorPane",
                room: "workspace.inspector"
            }
        });
    });

    it("rejects direct instanceName input as runtime identity", () => {
        let component = new Component();

        component.setRuntimeContract({
            pluginId: "ExistingPane",
            instanceId: "existingPane",
            room: "workspace.existing"
        });

        expect(() => component.setRuntimeContract({
            pluginId: "InspectorPane",
            instanceName: "rightInspectorPane",
            room: "workspace.inspector"
        })).toThrow("Component runtime instance identity must use instanceId");

        expect(component.getRuntimeIdentity()).toEqual({
            pluginId: "ExistingPane",
            instanceId: "existingPane",
            room: "workspace.existing"
        });
        expect(component.toConfig()).toMatchObject({
            runtime: {
                pluginId: "ExistingPane",
                instanceId: "existingPane",
                room: "workspace.existing"
            }
        });
        expect(component.toConfig().runtime).not.toHaveProperty("instanceName");
    });

    it("creates canonical runtime target for component intents", () => {
        let component = new Component();
        component.setName("FallbackComponent");

        expect(component.createRuntimeTarget()).toEqual({
            pluginId: "FallbackComponent",
            instanceId: null
        });

        component.setRuntimeContract({
            pluginId: "InspectorPane",
            instanceId: "rightInspectorPane",
            room: "workspace.inspector"
        });

        expect(component.createRuntimeTarget()).toEqual({
            pluginId: "InspectorPane",
            instanceId: "rightInspectorPane"
        });
    });

});
