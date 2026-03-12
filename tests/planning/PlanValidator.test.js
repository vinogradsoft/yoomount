import {describe, expect, it} from "vitest";
import PlanValidator from "../../src/planning/PlanValidator.js";
import {
    WORKSPACE_CLOSE_ACTIVE_CONTEXT,
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW
} from "../../src/planning/WorkspacePlanningIntentNames.js";

function createValidator(resolverOverrides = {}) {
    return new PlanValidator({
        resolver: {
            resolvePlanningContext() {
                return {
                    scope: {
                        workspace: {
                            activeContextId: "ctx-existing",
                            openContextIds: ["ctx-existing"]
                        }
                    }
                };
            },
            resolveRegisteredViews() {
                return [{viewId: "visual"}, {viewId: "source"}];
            },
            ...resolverOverrides
        }
    });
}

describe("PlanValidator", () => {

    it("validates alias-driven workspace plans against current context and view registry", () => {
        let validator = createValidator();

        let result = validator.validatePlan({
            steps: [
                {
                    type: "intent",
                    name: WORKSPACE_OPEN_CONTEXT,
                    meta: {
                        contextAlias: "@open:4"
                    }
                },
                {
                    type: "intent",
                    name: WORKSPACE_SELECT_CONTEXT,
                    meta: {
                        contextRef: "@open:4"
                    }
                },
                {
                    type: "intent",
                    name: WORKSPACE_SET_ACTIVE_VIEW,
                    meta: {
                        contextRef: "@open:4",
                        viewId: "source"
                    }
                },
                {
                    type: "intent",
                    name: WORKSPACE_CLOSE_ACTIVE_CONTEXT
                }
            ]
        });

        expect(result).toEqual({
            ok: true,
            errors: []
        });
    });

    it("reports missing or invalid context references, views and step shapes", () => {
        let validator = createValidator();

        let result = validator.validatePlan({
            steps: [
                null,
                {type: "effect", name: WORKSPACE_OPEN_CONTEXT},
                {type: "intent"},
                {
                    type: "intent",
                    name: WORKSPACE_SELECT_CONTEXT,
                    meta: {}
                },
                {
                    type: "intent",
                    name: WORKSPACE_SET_ACTIVE_VIEW,
                    meta: {
                        contextRef: "@open:99",
                        viewId: "unknown"
                    }
                },
                {
                    type: "intent",
                    name: WORKSPACE_SET_ACTIVE_VIEW,
                    meta: {
                        contextId: "ctx-existing",
                        viewId: "unknown"
                    }
                }
            ]
        }, {
            allow: [WORKSPACE_OPEN_CONTEXT, WORKSPACE_SELECT_CONTEXT, WORKSPACE_SET_ACTIVE_VIEW]
        });

        expect(result.ok).toBe(false);
        expect(result.errors).toEqual([
            {index: 0, code: "INVALID_STEP", message: "Plan step must be an object"},
            {index: 1, code: "UNSUPPORTED_STEP_TYPE", message: "Plan step type must be \"intent\""},
            {index: 2, code: "MISSING_INTENT_NAME", message: "Plan step intent name is required"},
            {index: 3, code: "MISSING_CONTEXT_REFERENCE", message: "Plan step requires contextRef, contextAlias, or contextId"},
            {index: 4, code: "UNKNOWN_CONTEXT_REFERENCE", message: "Unknown alias reference \"@open:99\""},
            {index: 5, code: "UNKNOWN_VIEW", message: "View \"unknown\" is not registered"}
        ]);
    });

    it("rejects intents outside the allowlist and active-close without active context", () => {
        let validator = createValidator({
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
        });

        let result = validator.validatePlan({
            steps: [
                {
                    type: "intent",
                    name: WORKSPACE_OPEN_CONTEXT
                },
                {
                    type: "intent",
                    name: WORKSPACE_CLOSE_ACTIVE_CONTEXT
                }
            ]
        }, {
            allow: [WORKSPACE_CLOSE_ACTIVE_CONTEXT]
        });

        expect(result).toEqual({
            ok: false,
            errors: [
                {
                    index: 0,
                    code: "INTENT_NOT_ALLOWED",
                    message: "Intent \"WORKSPACE_OPEN_CONTEXT\" is not allowed for planning"
                },
                {
                    index: 1,
                    code: "ACTIVE_CONTEXT_REQUIRED",
                    message: "Active workspace context is required for WORKSPACE_CLOSE_ACTIVE_CONTEXT"
                }
            ]
        });
    });

});
