import {describe, expect, it, vi} from "vitest";
import PLUGIN_DEFINITION_REPLAY_POLICY_PACK from "../../src/bus/PluginDefinitionReplayPolicyPack.js";
import PluginDefinitionRegistry from "../../src/bus/PluginDefinitionRegistry.js";
import {createRuntimePluginDefinitionDescriptor} from "../../src/bus/RuntimePluginDefinitionDescriptor.js";
import PlanningPlugin from "../../src/components/PlanningPlugin.js";
import {WORKSPACE_HOST_CAPABILITY} from "../../src/planning/WorkspaceCapabilityNames.js";
import {
    PLANNING_BUILD_REQUEST,
    PLANNING_EXECUTE_PLAN,
    PLANNING_RUN_LOCAL,
    PLANNING_RUN_REMOTE,
    PLANNING_VALIDATE_PLAN,
    PLANNING_MESSAGE_ROOM,
    PLANNING_REQUEST_BUILT,
    PLANNING_REQUEST_FAMILY
} from "../../src/planning/PlanningMessageNames.js";
import {
    WORKSPACE_SET_ACTIVE_VIEW
} from "../../src/planning/WorkspacePlanningIntentNames.js";

function createWorkspaceHost() {
    return {
        getActiveContextId() {
            return "ctx-a";
        },
        getContextDescriptors() {
            return [{
                contextId: "ctx-a",
                label: "Document A",
                contextData: {
                    activeViewId: "visual",
                    views: ["visual", "source"]
                }
            }];
        },
        getContextApi() {
            return {
                getContextComponent() {
                    return {
                        getSelection() {
                            return {path: ["root", "node-a"]};
                        },
                        getAvailableViews() {
                            return ["visual", "preview"];
                        }
                    };
                }
            };
        },
        getEditorViews() {
            return [{viewId: "visual", providerName: "global"}];
        }
    };
}

describe("PlanningPlugin", () => {

    it("adopts capability resolver from sender bus and builds requests through workspace-host capability", () => {
        let workspaceHost = createWorkspaceHost();
        let capabilityResolver = {
            resolve: vi.fn(() => ({
                api: workspaceHost
            }))
        };
        let sender = {
            getBus() {
                return {
                    getCapabilityResolver() {
                        return capabilityResolver;
                    }
                };
            }
        };
        let plugin = new PlanningPlugin();

        plugin.setSender(sender);

        let request = plugin.buildRequest({
            goal: "Inspect current document"
        });

        expect(plugin.getCapabilityResolver()).toBe(capabilityResolver);
        expect(capabilityResolver.resolve).toHaveBeenCalledWith(WORKSPACE_HOST_CAPABILITY, {
            scope: "global"
        });
        expect(request.refs.contextId).toBe("ctx-a");
        expect(request.scope.workspace).toEqual({
            activeContextId: "ctx-a",
            activeViewId: "visual",
            openContextIds: ["ctx-a"]
        });
        expect(request.scope.selection).toEqual({
            path: ["root", "node-a"]
        });
        expect(request.capabilities.views).toEqual([
            {viewId: "visual", type: null, providerName: "global"},
            {viewId: "source", type: null, providerName: null},
            {viewId: "preview", type: null, providerName: null}
        ]);
    });

    it("passes a configured workspace-host capability query to planning resolution", () => {
        let workspaceHost = createWorkspaceHost();
        let capabilityResolver = {
            resolve: vi.fn(() => ({
                api: workspaceHost
            }))
        };
        let sender = {
            getBus() {
                return {
                    getCapabilityResolver() {
                        return capabilityResolver;
                    }
                };
            }
        };
        let plugin = new PlanningPlugin({
            workspaceHostCapabilityQuery: {
                room: "workspace.right",
                preferInstanceId: "rightWorkspace"
            }
        });

        plugin.setSender(sender);
        plugin.buildRequest({
            goal: "Inspect current document"
        });

        expect(capabilityResolver.resolve).toHaveBeenCalledWith(WORKSPACE_HOST_CAPABILITY, {
            scope: "global",
            room: "workspace.right",
            preferInstanceId: "rightWorkspace"
        });
    });

    it("snapshots local planner plans before validation and execution", async () => {
        let hostedComponent = {
            getParent() {
                return null;
            },
            getId() {
                return "hosted-a";
            }
        };
        let sourcePlan = {
            steps: [{
                type: "intent",
                name: WORKSPACE_SET_ACTIVE_VIEW,
                meta: {
                    contextId: "ctx-a",
                    viewId: "visual",
                    component: hostedComponent
                }
            }]
        };
        let validatorPlan = null;
        let executorPlan = null;
        let plugin = new PlanningPlugin({
            requestBuilder: {
                build: vi.fn(() => ({
                    requestId: "req-a",
                    refs: {
                        contextId: "ctx-a"
                    }
                }))
            },
            validator: {
                validatePlan: vi.fn((plan) => {
                    validatorPlan = plan;
                    plan.steps[0].meta.viewId = "validator-mutated";
                    return {
                        ok: true,
                        errors: []
                    };
                })
            },
            executor: {
                execute: vi.fn((plan) => {
                    executorPlan = plan;
                    plan.steps[0].meta.viewId = "executor-mutated";
                    return {
                        ok: true,
                        errors: [],
                        executed: []
                    };
                })
            },
            planner: vi.fn(() => ({
                plan: sourcePlan,
                explanation: "Use visual view"
            }))
        });

        let result = await plugin.runLocalPlanning();

        expect(result.plan).not.toBe(sourcePlan);
        expect(result.plan.steps[0].meta.viewId).toBe("visual");
        expect(result.plan.steps[0].meta.component).toBe(hostedComponent);
        expect(validatorPlan).not.toBe(sourcePlan);
        expect(validatorPlan).not.toBe(result.plan);
        expect(executorPlan).not.toBe(sourcePlan);
        expect(executorPlan).not.toBe(result.plan);

        sourcePlan.steps[0].meta.viewId = "source-mutated";

        expect(result.plan.steps[0].meta.viewId).toBe("visual");
    });

    it("snapshots remote planner plans and diagnostics", async () => {
        let sourcePlan = {
            steps: [{
                type: "intent",
                name: WORKSPACE_SET_ACTIVE_VIEW,
                meta: {
                    contextId: "ctx-a",
                    viewId: "visual"
                }
            }]
        };
        let diagnostics = [{
            code: "REMOTE_WARNING",
            details: {
                severity: "low"
            }
        }];
        let plugin = new PlanningPlugin({
            requestBuilder: {
                build: vi.fn(() => ({
                    requestId: "req-remote",
                    refs: {
                        contextId: "ctx-a"
                    }
                }))
            },
            validator: {
                validatePlan: vi.fn(() => ({
                    ok: true,
                    errors: []
                }))
            },
            remoteAdapter: {
                requestPlan: vi.fn(() => ({
                    plan: sourcePlan,
                    diagnostics: diagnostics,
                    status: "ready"
                }))
            }
        });

        let result = await plugin.runRemotePlanning({
            execute: false
        });

        expect(result.plan).not.toBe(sourcePlan);
        expect(result.diagnostics).not.toBe(diagnostics);
        expect(result.plan.steps[0].meta.viewId).toBe("visual");
        expect(result.diagnostics[0]).toEqual({
            code: "REMOTE_WARNING",
            details: {
                severity: "low"
            }
        });
        expect(result.status).toBe("ready");

        sourcePlan.steps[0].meta.viewId = "source-mutated";
        diagnostics[0].details.severity = "high";

        expect(result.plan.steps[0].meta.viewId).toBe("visual");
        expect(result.diagnostics[0].details.severity).toBe("low");
    });

    it("declares and emits planning messages with request/fact descriptors", () => {
        let sender = {
            sendMessage: vi.fn(() => true)
        };
        let plugin = new PlanningPlugin();

        plugin.setSender(sender);

        expect(plugin.getTransportMessageDescriptors().accept[PLANNING_BUILD_REQUEST]).toEqual({
            family: "request",
            room: PLANNING_MESSAGE_ROOM,
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });
        expect(plugin.getTransportMessageDescriptors().publish[PLANNING_REQUEST_BUILT]).toEqual({
            family: "fact",
            room: PLANNING_MESSAGE_ROOM,
            semantic: "semantic",
            transient: false
        });

        expect(plugin.emit(PLANNING_REQUEST_BUILT, {
            requestId: "req-1"
        })).toBe(true);

        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: PLANNING_REQUEST_BUILT,
                family: "fact",
                room: PLANNING_MESSAGE_ROOM,
                semantic: "semantic",
                transient: false,
                meta: {
                    requestId: "req-1"
                },
                priority: 1
            }
        });
        expect(plugin.getTransportMessageDescriptors().accept[PLANNING_BUILD_REQUEST].family).toBe(PLANNING_REQUEST_FAMILY);
    });

    it("contributes only planning request messages to macro record/replay policy", () => {
        let plugin = new PlanningPlugin();
        let registry = new PluginDefinitionRegistry();
        registry.upsert(createRuntimePluginDefinitionDescriptor(plugin));
        let bus = {
            getPluginDefinitionRegistry() {
                return registry;
            }
        };

        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus})).toEqual([
            PLANNING_BUILD_REQUEST,
            PLANNING_VALIDATE_PLAN,
            PLANNING_EXECUTE_PLAN,
            PLANNING_RUN_LOCAL,
            PLANNING_RUN_REMOTE
        ]);
        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus})).toEqual([
            PLANNING_BUILD_REQUEST,
            PLANNING_VALIDATE_PLAN,
            PLANNING_EXECUTE_PLAN,
            PLANNING_RUN_LOCAL,
            PLANNING_RUN_REMOTE
        ]);
    });

});
