import {describe, expect, it} from "vitest";
import {
    normalizeComponentRuntimeConfig,
    normalizeComponentNodeConfig,
    normalizeComponentNodeList,
    normalizeComponentTreeDefinition
} from "../../src/bootstrap/ComponentNodeConfig.js";

describe("ComponentNodeConfig", () => {

    it("normalizes component nodes on the canonical role/runtime/state/children contract", () => {
        let input = {
            component: "ProjectPanel",
            role: "center",
            space: "ignored-center",
            runtime: {
                pluginId: "ProjectPanelRuntime",
                instanceId: "projectPanel",
                room: "workspace.project.panel"
            },
            roleOverrides: {
                details: "[data-ym-role='details']"
            },
            state: {
                selected: true
            },
            children: [{
                component: "TabbedPane",
                role: "details",
                runtime: {
                    pluginId: "ProjectDetailsTabs",
                    instanceId: "projectDetailsTabs",
                    room: "workspace.project.details"
                },
                ignoredField: "not part of the component node contract"
            }]
        };

        let normalized = normalizeComponentNodeConfig(input, "layout.children[0]");

        expect(normalized).toEqual({
            component: "ProjectPanel",
            role: "center",
            runtime: {
                pluginId: "ProjectPanelRuntime",
                instanceId: "projectPanel",
                room: "workspace.project.panel"
            },
            roleOverrides: {
                details: "[data-ym-role='details']"
            },
            state: {
                selected: true
            },
            children: [{
                component: "TabbedPane",
                role: "details",
                runtime: {
                    pluginId: "ProjectDetailsTabs",
                    instanceId: "projectDetailsTabs",
                    room: "workspace.project.details"
                }
            }]
        });
        expect(input.children[0].ignoredField).toBe("not part of the component node contract");
    });

    it("requires component and role for every visible layout node", () => {
        expect(() => normalizeComponentNodeList([{
            role: "center"
        }], "layout.children")).toThrow("layout.children[0].component must be a non-empty string");

        expect(() => normalizeComponentNodeList([{
            component: "TabbedPane"
        }], "layout.children")).toThrow("layout.children[0].role must be a non-empty string");
    });

    it("validates runtime and children shape when those fields are present", () => {
        expect(() => normalizeComponentNodeConfig({
            component: "TabbedPane",
            role: "center",
            runtime: {
                instanceId: "workspaceTabs"
            }
        }, "layout.children[0]")).toThrow("layout.children[0].runtime.pluginId must be a non-empty string");

        expect(() => normalizeComponentNodeConfig({
            component: "TabbedPane",
            role: "center",
            children: {}
        }, "layout.children[0]")).toThrow("layout.children[0].children must be an array");
    });

    it("rejects runtime instanceName aliases", () => {
        expect(() => normalizeComponentRuntimeConfig({
            pluginId: "WorkspaceTabs",
            instanceName: "workspaceTabs"
        }, "layout.runtime")).toThrow("layout.runtime instance identity must use instanceId");

        expect(() => normalizeComponentNodeConfig({
            component: "TabbedPane",
            role: "center",
            runtime: {
                pluginId: "WorkspaceTabs",
                instanceName: "workspaceTabs"
            }
        }, "layout.children[0]")).toThrow("layout.children[0].runtime instance identity must use instanceId");
    });

    it("normalizes component tree root runtime identity", () => {
        expect(normalizeComponentTreeDefinition({
            runtime: {
                pluginId: "RootFrame",
                instanceId: "rootFrame",
                room: "workspace.frame"
            }
        }, "layout")).toEqual({
            runtime: {
                pluginId: "RootFrame",
                instanceId: "rootFrame",
                room: "workspace.frame"
            }
        });

        expect(() => normalizeComponentTreeDefinition({
            runtime: {
                pluginId: "RootFrame",
                instanceName: "rootFrame"
            }
        }, "layout")).toThrow("layout.runtime instance identity must use instanceId");
    });

    it("normalizes only component tree children while preserving frame envelope fields", () => {
        let normalized = normalizeComponentTreeDefinition({
            name: "workspace",
            plugins: {
                assembly: []
            },
            children: [{
                component: "TabbedPane",
                role: "center"
            }]
        }, "definition");

        expect(normalized).toEqual({
            name: "workspace",
            plugins: {
                assembly: []
            },
            children: [{
                component: "TabbedPane",
                role: "center"
            }]
        });
    });

});
