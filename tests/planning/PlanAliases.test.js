import {describe, expect, it} from "vitest";
import {
    ACTIVE_CONTEXT_ALIAS,
    LAST_OPENED_CONTEXT_ALIAS,
    createAndAssignOpenAlias,
    createOpenAlias,
    createPlanAliasState,
    openContextInAliasState,
    removeContextFromAliasState,
    resolveContextReference,
    resolvePlanContextId,
    selectContextInAliasState
} from "../../src/planning/PlanAliases.js";

describe("PlanAliases", () => {

    it("resolves context reference from canonical meta fields in priority order", () => {
        expect(resolveContextReference({contextRef: "@open:1", contextAlias: "@active", contextId: "ctx-1"})).toBe("@open:1");
        expect(resolveContextReference({contextAlias: "@active", contextId: "ctx-1"})).toBe("@active");
        expect(resolveContextReference({contextId: "ctx-1"})).toBe("ctx-1");
        expect(resolveContextReference({})).toBe(null);
    });

    it("creates alias state with normalized active and open context ownership", () => {
        let state = createPlanAliasState({
            activeContextId: "ctx-2",
            openContextIds: ["ctx-1", null, "ctx-2", ""]
        });

        expect(state.openContextIds).toEqual(["ctx-1", "ctx-2"]);
        expect(state.activeContextId).toBe("ctx-2");
        expect(state.lastOpenedAlias).toBe(null);
        expect(state.aliasToContextId.size).toBe(0);
    });

    it("opens contexts with generated or explicit aliases and resolves them back", () => {
        let state = createPlanAliasState();

        let firstAlias = openContextInAliasState(state, "ctx-1");
        let explicitAlias = createAndAssignOpenAlias(state, "ctx-2", createOpenAlias(5));

        expect(firstAlias).toBe("@open:1");
        expect(explicitAlias).toBe("@open:5");
        expect(state.nextOpenIndex).toBe(5);
        expect(state.activeContextId).toBe("ctx-1");
        expect(state.lastOpenedAlias).toBe("@open:5");
        expect(resolvePlanContextId(state, ACTIVE_CONTEXT_ALIAS)).toBe("ctx-1");
        expect(resolvePlanContextId(state, LAST_OPENED_CONTEXT_ALIAS)).toBe("ctx-2");
        expect(resolvePlanContextId(state, "@open:5")).toBe("ctx-2");
        expect(resolvePlanContextId(state, "ctx-3")).toBe("ctx-3");
    });

    it("selects and removes contexts while keeping alias ownership consistent", () => {
        let state = createPlanAliasState({openContextIds: ["ctx-1", "ctx-2"], activeContextId: "ctx-1"});

        openContextInAliasState(state, "ctx-1", "@open:1");
        openContextInAliasState(state, "ctx-2", "@open:2");

        expect(selectContextInAliasState(state, "ctx-2")).toBe(true);
        expect(state.activeContextId).toBe("ctx-2");
        expect(selectContextInAliasState(state, "ctx-3")).toBe(false);

        expect(removeContextFromAliasState(state, "ctx-2")).toBe(true);
        expect(state.openContextIds).toEqual(["ctx-1"]);
        expect(state.activeContextId).toBe("ctx-1");
        expect(resolvePlanContextId(state, "@open:2")).toBe(null);
        expect(state.lastOpenedAlias).toBe(null);
    });

});
