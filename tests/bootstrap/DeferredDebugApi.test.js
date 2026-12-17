import {describe, expect, it, vi} from "vitest";
import {
    createDeferredDebugApi,
    syncDeferredDebugApi
} from "../../src/bootstrap/DeferredDebugApi.js";

describe("DeferredDebugApi", () => {

    it("exposes a stable empty surface when no deferred inspector is installed", () => {
        let bus = {
            getDeferredEndpointInspector() {
                return null;
            }
        };
        let api = createDeferredDebugApi(() => ({
            bus: bus
        }));

        expect(api.getBus()).toBe(bus);
        expect(api.getInspector()).toBe(null);
        expect(api.list()).toEqual([]);
        expect(api.getByPluginId("plug.vis")).toBe(null);
        expect(api.listByPluginId("plug.vis")).toEqual([]);
        expect(api.getByInstanceId("plug.vis#1")).toBe(null);
        expect(api.getBufferedSummary("plug.vis")).toBe(null);
        expect(api.getBufferedMessages("plug.vis")).toEqual([]);
        expect(api.getTransitions("plug.vis")).toEqual([]);
        expect(api.getMessageDiagnostics("plug.vis")).toEqual({});
        expect(api.getRequirementDiagnostics("plug.vis")).toBe(null);
        expect(api.getActivationDiagnostics("plug.vis")).toBe(null);
        expect(api.listActivationIssues()).toEqual([]);
        expect(api.listRequirementIssues()).toEqual([]);
        expect(api.getHealth()).toBe(null);
        expect(api.unsubscribe(() => {
        })).toBe(false);
    });

    it("delegates to the bus-scoped deferred endpoint inspector and syncs the grouped namespace", () => {
        let descriptor = {
            pluginId: "plug.vis",
            instanceId: null,
            definitionState: "deferred",
            endpointState: "deferred",
            activationState: "idle",
            ready: false,
            activationTrigger: null,
            bufferedCount: 1,
            bufferedNames: ["WORKSPACE_OPEN_CONTEXT"],
            oldestBufferedAt: 1,
            newestBufferedAt: 1,
            lastActivationError: null,
            lastTransitionAt: 1
        };
        let inspector = {
            list() {
                return [descriptor];
            },
            getByPluginId(pluginId) {
                return pluginId === "plug.vis" ? descriptor : null;
            },
            listByPluginId(pluginId) {
                return pluginId === "plug.vis" ? [descriptor] : [];
            },
            getByInstanceId(instanceId) {
                return instanceId === "plug.vis#1" ? descriptor : null;
            },
            getBufferedSummary() {
                return {
                    bufferedCount: 1,
                    bufferedNames: ["WORKSPACE_OPEN_CONTEXT"]
                };
            },
            getBufferedMessages() {
                return [{
                    index: 0,
                    name: "WORKSPACE_OPEN_CONTEXT"
                }];
            },
            getTransitions() {
                return [{
                    from: "deferred",
                    to: "activating"
                }];
            },
            getMessageDiagnostics() {
                return {
                    WORKSPACE_OPEN_CONTEXT: {
                        policy: "buffer",
                        bufferLimit: 1
                    }
                };
            },
            getRequirementDiagnostics() {
                return {
                    required: [{
                        requirement: {
                            name: "workspace-host",
                            scope: "global"
                        },
                        status: "ready",
                        providers: []
                    }],
                    optional: []
                };
            },
            getActivationDiagnostics() {
                return {
                    canActivate: false,
                    issues: [{
                        code: "missing-self-src"
                    }]
                };
            },
            listActivationIssues(options = {}) {
                return options.includeNonLazy === true
                    ? [{
                        pluginId: "plug.vis",
                        instanceId: "plug.vis#1",
                        activationDiagnostics: {
                            canActivate: false,
                            issues: [{
                                code: "missing-self-src"
                            }]
                        }
                    }]
                    : [];
            },
            listRequirementIssues(options = {}) {
                return options.includeOptional === true
                    ? [{
                        pluginId: "plug.vis",
                        instanceId: "plug.vis#1",
                        required: [],
                        optional: [{
                            status: "missing"
                        }]
                    }]
                    : [];
            },
            getHealth(options = {}) {
                return {
                    healthy: options.includeOptional !== true,
                    summary: {
                        total: 1
                    },
                    issues: {
                        activation: 0,
                        requirements: options.includeOptional === true ? 1 : 0
                    },
                    activationIssues: [],
                    requirementIssues: options.includeOptional === true
                        ? [{
                            pluginId: "plug.vis"
                        }]
                        : []
                };
            },
            subscribe: vi.fn(() => "subscribed"),
            unsubscribe: vi.fn(() => true)
        };
        let bus = {
            getDeferredEndpointInspector() {
                return inspector;
            }
        };
        let target = {
            __YM_BOOTSTRAP_DEBUG__: {}
        };

        let api = createDeferredDebugApi(() => ({
            bus: bus
        }));

        expect(api.list()).toEqual([descriptor]);
        expect(api.getByPluginId("plug.vis")).toBe(descriptor);
        expect(api.listByPluginId("plug.vis")).toEqual([descriptor]);
        expect(api.getByInstanceId("plug.vis#1")).toBe(descriptor);
        expect(api.getBufferedSummary("plug.vis")).toEqual({
            bufferedCount: 1,
            bufferedNames: ["WORKSPACE_OPEN_CONTEXT"]
        });
        expect(api.getBufferedMessages("plug.vis")).toEqual([{
            index: 0,
            name: "WORKSPACE_OPEN_CONTEXT"
        }]);
        expect(api.getTransitions("plug.vis")).toEqual([{
            from: "deferred",
            to: "activating"
        }]);
        expect(api.getMessageDiagnostics("plug.vis")).toEqual({
            WORKSPACE_OPEN_CONTEXT: {
                policy: "buffer",
                bufferLimit: 1
            }
        });
        expect(api.getRequirementDiagnostics("plug.vis")).toEqual({
            required: [{
                requirement: {
                    name: "workspace-host",
                    scope: "global"
                },
                status: "ready",
                providers: []
            }],
            optional: []
        });
        expect(api.getActivationDiagnostics("plug.vis")).toEqual({
            canActivate: false,
            issues: [{
                code: "missing-self-src"
            }]
        });
        expect(api.listActivationIssues()).toEqual([]);
        expect(api.listActivationIssues({
            includeNonLazy: true
        })).toEqual([{
            pluginId: "plug.vis",
            instanceId: "plug.vis#1",
            activationDiagnostics: {
                canActivate: false,
                issues: [{
                    code: "missing-self-src"
                }]
            }
        }]);
        expect(api.listRequirementIssues()).toEqual([]);
        expect(api.listRequirementIssues({
            includeOptional: true
        })).toEqual([{
            pluginId: "plug.vis",
            instanceId: "plug.vis#1",
            required: [],
            optional: [{
                status: "missing"
            }]
        }]);
        expect(api.getHealth()).toEqual({
            healthy: true,
            summary: {
                total: 1
            },
            issues: {
                activation: 0,
                requirements: 0
            },
            activationIssues: [],
            requirementIssues: []
        });
        expect(api.getHealth({
            includeOptional: true
        })).toEqual({
            healthy: false,
            summary: {
                total: 1
            },
            issues: {
                activation: 0,
                requirements: 1
            },
            activationIssues: [],
            requirementIssues: [{
                pluginId: "plug.vis"
            }]
        });
        expect(api.subscribe(() => {
        })).toBe("subscribed");
        expect(api.unsubscribe(() => {
        })).toBe(true);

        syncDeferredDebugApi(target, () => ({
            bus: bus
        }));
        expect(target.__YM_BOOTSTRAP_DEBUG__.deferred).toBeTruthy();
        expect(target.__YM_BOOTSTRAP_DEBUG__.deferred.list()).toEqual([descriptor]);

        syncDeferredDebugApi(target, () => null);
        expect(target.__YM_BOOTSTRAP_DEBUG__.deferred).toBeUndefined();
    });

    it("does not expose ambiguous pluginId-only records through delegated inspectors", () => {
        let left = {
            pluginId: "plug.vis",
            instanceId: "left"
        };
        let right = {
            pluginId: "plug.vis",
            instanceId: "right"
        };
        let inspector = {
            getByPluginId() {
                return left;
            },
            listByPluginId(pluginId) {
                return pluginId === "plug.vis" ? [left, right] : [];
            },
            getByInstanceId(instanceId) {
                return instanceId === "right" ? right : null;
            },
            getBufferedSummary() {
                return {
                    bufferedCount: 1
                };
            },
            getBufferedMessages() {
                return [{
                    name: "PING"
                }];
            },
            getTransitions() {
                return [{
                    to: "activating"
                }];
            },
            getMessageDiagnostics() {
                return {
                    PING: {
                        policy: "buffer"
                    }
                };
            },
            getRequirementDiagnostics() {
                return {
                    required: []
                };
            },
            getActivationDiagnostics() {
                return {
                    canActivate: true
                };
            }
        };
        let api = createDeferredDebugApi(() => ({
            bus: {
                getDeferredEndpointInspector() {
                    return inspector;
                }
            }
        }));

        expect(api.getByPluginId("plug.vis")).toBe(null);
        expect(api.getBufferedSummary("plug.vis")).toBe(null);
        expect(api.getBufferedMessages("plug.vis")).toEqual([]);
        expect(api.getTransitions("plug.vis")).toEqual([]);
        expect(api.getMessageDiagnostics("plug.vis")).toEqual({});
        expect(api.getRequirementDiagnostics("plug.vis")).toBe(null);
        expect(api.getActivationDiagnostics("plug.vis")).toBe(null);

        expect(api.getByInstanceId("right")).toBe(right);
        expect(api.getBufferedSummary({
            pluginId: "plug.vis",
            instanceId: "right"
        })).toEqual({
            bufferedCount: 1
        });
    });

});
