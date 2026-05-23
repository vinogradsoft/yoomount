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

    it("does not treat direct instanceName input as runtime identity", () => {
        let component = new Component();

        component.setRuntimeContract({
            pluginId: "InspectorPane",
            instanceName: "rightInspectorPane",
            room: "workspace.inspector"
        });

        expect(component.getRuntimeIdentity()).toEqual({
            pluginId: "InspectorPane",
            instanceId: null,
            room: "workspace.inspector"
        });
        expect(component.toConfig()).toMatchObject({
            runtime: {
                pluginId: "InspectorPane",
                room: "workspace.inspector"
            }
        });
        expect(component.toConfig().runtime).not.toHaveProperty("instanceName");
    });

});
