import {describe, expect, it, vi} from "vitest";
import PlanExecutor from "../../src/planning/PlanExecutor.js";
import {
    WORKSPACE_CLOSE_CONTEXT,
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW
} from "../../src/planning/WorkspacePlanningIntentNames.js";

function createWorkspaceHost() {
    let activeContextId = null;
    let descriptors = [];
    let contentById = new Map();

    return {
        openContext: vi.fn(({contextId, content, title, contextData, select}) => {
            let resolvedContextId = contextId;
            let resolvedContextData = contextData != null ? contextData : {};
            descriptors.push({
                contextId: resolvedContextId,
                label: title,
                contextData: {
                    ...resolvedContextData
                }
            });
            if (content != null) {
                contentById.set(resolvedContextId, content);
            }
            if (select !== false) {
                activeContextId = resolvedContextId;
            }
            return {
                contextId: resolvedContextId
            };
        }),
        selectContext: vi.fn((contextId) => {
            activeContextId = contextId;
            return true;
        }),
        closeContext: vi.fn((contextId) => {
            let index = descriptors.findIndex((descriptor) => descriptor.contextId === contextId);
            if (index === -1) {
                return false;
            }
            descriptors.splice(index, 1);
            contentById.delete(contextId);
            activeContextId = descriptors.length > 0 ? descriptors[0].contextId : null;
            return true;
        }),
        updateContext: vi.fn((contextId, patch) => {
            let descriptor = descriptors.find((item) => item.contextId === contextId);
            if (descriptor == null) {
                return false;
            }
            descriptor.contextData = {
                ...(descriptor.contextData || {}),
                ...(patch != null ? patch.contextData : {})
            };
            return true;
        }),
        getActiveContextId() {
            return activeContextId;
        },
        getContextApi(contextId) {
            return {
                getContextComponent() {
                    return contentById.get(contextId) || null;
                }
            };
        },
        getContextDescriptors() {
            return descriptors.slice();
        }
    };
}

describe("PlanExecutor", () => {

    it("executes workspace plans through canonical workspace host api and alias state", () => {
        let workspaceHost = createWorkspaceHost();
        let hosted = {
            activeViewId: null,
            getParent() {
                return null;
            },
            getId() {
                return "hosted-a";
            },
            setActiveViewId(viewId) {
                this.activeViewId = viewId;
            }
        };
        let executor = new PlanExecutor({
            resolver: {
                resolveWorkspaceHost() {
                    return workspaceHost;
                },
                resolvePlanningContext() {
                    return {
                        scope: {
                            workspace: {
                                activeContextId: null,
                                openContextIds: []
                            }
                        }
                    };
                }
            }
        });

        let result = executor.execute({
            steps: [
                {
                    type: "intent",
                    name: WORKSPACE_OPEN_CONTEXT,
                    meta: {
                        contextId: "ctx-a",
                        contextAlias: "@open:9",
                        title: "Document A",
                        activeViewId: "visual",
                        component: hosted,
                        resourceRef: "resource:a"
                    }
                },
                {
                    type: "intent",
                    name: WORKSPACE_SELECT_CONTEXT,
                    meta: {
                        contextRef: "@open:9"
                    }
                },
                {
                    type: "intent",
                    name: WORKSPACE_SET_ACTIVE_VIEW,
                    meta: {
                        contextRef: "@open:9",
                        viewId: "source"
                    }
                },
                {
                    type: "intent",
                    name: WORKSPACE_CLOSE_CONTEXT,
                    meta: {
                        contextRef: "@open:9"
                    }
                }
            ]
        }, {
            validate: false
        });

        expect(result.ok).toBe(true);
        expect(result.executed).toEqual([
            {
                index: 0,
                name: WORKSPACE_OPEN_CONTEXT,
                ok: true,
                resolvedContextId: "ctx-a",
                contextAlias: "@open:9"
            },
            {
                index: 1,
                name: WORKSPACE_SELECT_CONTEXT,
                ok: true,
                resolvedContextId: "ctx-a"
            },
            {
                index: 2,
                name: WORKSPACE_SET_ACTIVE_VIEW,
                ok: true,
                resolvedContextId: "ctx-a",
                resolvedViewId: "source"
            },
            {
                index: 3,
                name: WORKSPACE_CLOSE_CONTEXT,
                ok: true,
                resolvedContextId: "ctx-a"
            }
        ]);
        expect(hosted.activeViewId).toBe("source");
        expect(workspaceHost.openContext).toHaveBeenCalledWith({
            contextId: "ctx-a",
            content: hosted,
            select: true,
            title: "Document A",
            contextData: {
                activeViewId: "visual",
                resourceRef: "resource:a"
            }
        });
        expect(workspaceHost.selectContext).toHaveBeenCalledWith("ctx-a");
        expect(workspaceHost.updateContext).toHaveBeenCalledWith("ctx-a", {
            contextData: {
                activeViewId: "source"
            }
        });
        expect(workspaceHost.closeContext).toHaveBeenCalledWith("ctx-a");
    });

    it("lets hosted components handle planning context updates through root api", () => {
        let workspaceHost = createWorkspaceHost();
        let hosted = {
            activeViewId: null,
            updates: [],
            getParent() {
                return null;
            },
            getId() {
                return "hosted-planning";
            },
            updatePlanningContext(patch) {
                this.updates.push(patch);
                this.activeViewId = patch.activeViewId;
                return true;
            },
            setActiveViewId: vi.fn()
        };
        let executor = new PlanExecutor({
            resolver: {
                resolveWorkspaceHost() {
                    return workspaceHost;
                },
                resolvePlanningContext() {
                    return {
                        scope: {
                            workspace: {
                                activeContextId: null,
                                openContextIds: []
                            }
                        }
                    };
                }
            }
        });

        let result = executor.execute({
            steps: [
                {
                    type: "intent",
                    name: WORKSPACE_OPEN_CONTEXT,
                    meta: {
                        contextId: "ctx-planning",
                        component: hosted
                    }
                },
                {
                    type: "intent",
                    name: WORKSPACE_SET_ACTIVE_VIEW,
                    meta: {
                        contextId: "ctx-planning",
                        viewId: "outline"
                    }
                }
            ]
        }, {
            validate: false
        });

        expect(result.ok).toBe(true);
        expect(hosted.updates).toEqual([{
            activeViewId: "outline"
        }]);
        expect(hosted.activeViewId).toBe("outline");
        expect(hosted.setActiveViewId).not.toHaveBeenCalled();
    });

    it("short-circuits execution on validation errors", () => {
        let validator = {
            validatePlan: vi.fn(() => ({
                ok: false,
                errors: [{index: 0, code: "INVALID", message: "Nope"}]
            }))
        };
        let executor = new PlanExecutor({
            resolver: {
                resolveWorkspaceHost() {
                    return createWorkspaceHost();
                }
            },
            validator
        });

        let result = executor.execute({
            steps: [
                {
                    type: "intent",
                    name: WORKSPACE_OPEN_CONTEXT
                }
            ]
        });

        expect(result).toEqual({
            ok: false,
            errors: [{index: 0, code: "INVALID", message: "Nope"}],
            executed: []
        });
    });

    it("reports missing workspace host and unsupported intents as execution errors", () => {
        let withoutWorkspaceHost = new PlanExecutor();
        let unsupported = new PlanExecutor({
            resolver: {
                resolveWorkspaceHost() {
                    return createWorkspaceHost();
                },
                resolvePlanningContext() {
                    return {
                        scope: {
                            workspace: {
                                activeContextId: null,
                                openContextIds: []
                            }
                        }
                    };
                }
            }
        });

        expect(withoutWorkspaceHost.execute({steps: []})).toEqual({
            ok: false,
            errors: [
                {
                    index: -1,
                    code: "WORKSPACE_HOST_REQUIRED",
                    message: "PlanExecutor requires a workspace host capability"
                }
            ],
            executed: []
        });

        expect(unsupported.execute({
            steps: [
                {
                    type: "intent",
                    name: "UNKNOWN_INTENT",
                    meta: {}
                }
            ]
        }, {
            validate: false
        })).toEqual({
            ok: false,
            errors: [
                {
                    index: 0,
                    code: "UNSUPPORTED_INTENT",
                    message: "Unsupported planning intent \"UNKNOWN_INTENT\""
                }
            ],
            executed: [
                {
                    index: 0,
                    name: "UNKNOWN_INTENT",
                    ok: false,
                    errors: [
                        {
                            index: 0,
                            code: "UNSUPPORTED_INTENT",
                            message: "Unsupported planning intent \"UNKNOWN_INTENT\""
                        }
                    ]
                }
            ]
        });
    });

});
