import {describe, expect, it} from "vitest";
import PlanRequestBuilder from "../../src/planning/PlanRequestBuilder.js";
import {
    WORKSPACE_CLOSE_ACTIVE_CONTEXT,
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW
} from "../../src/planning/WorkspacePlanningIntentNames.js";

describe("PlanRequestBuilder", () => {

    it("builds normalized planning requests from the resolver contract", () => {
        let planningContext = {
            scope: {
                workspace: {
                    activeContextId: "ctx-1",
                    activeViewId: "visual",
                    openContextIds: ["ctx-1", "ctx-2"]
                },
                selection: {path: ["a"]}
            },
            refs: {
                contextId: "ctx-1",
                resourceRef: "resource:a",
                snapshotId: "snap-1"
            },
            stateDigest: {
                kind: "workspace-document",
                title: "Doc A"
            }
        };
        let registeredViews = [
            {viewId: "visual"},
            {viewId: "source", type: "text"}
        ];
        let resolver = {
            resolvePlanningContext() {
                return planningContext;
            },
            resolveRegisteredViews() {
                return registeredViews;
            }
        };
        let builder = new PlanRequestBuilder({resolver});

        let request = builder.build({
            requestId: "req-1",
            sessionId: "sess-1",
            goal: "Open the source view",
            contextId: "ctx-1",
            history: ["WORKSPACE_OPEN_CONTEXT", {name: "WORKSPACE_SET_ACTIVE_VIEW"}]
        });

        expect(request).toEqual({
            requestId: "req-1",
            sessionId: "sess-1",
            goal: {
                type: "user-task",
                text: "Open the source view"
            },
            scope: {
                workspace: {
                    activeContextId: "ctx-1",
                    activeViewId: "visual",
                    openContextIds: ["ctx-1", "ctx-2"]
                },
                selection: {path: ["a"]}
            },
            refs: {
                contextId: "ctx-1",
                resourceRef: "resource:a",
                snapshotId: "snap-1"
            },
            stateDigest: {
                kind: "workspace-document",
                title: "Doc A"
            },
            capabilities: {
                intents: [
                    WORKSPACE_OPEN_CONTEXT,
                    WORKSPACE_SELECT_CONTEXT,
                    WORKSPACE_SET_ACTIVE_VIEW,
                    WORKSPACE_CLOSE_ACTIVE_CONTEXT
                ],
                views: [
                    {viewId: "visual"},
                    {viewId: "source", type: "text"}
                ],
                readOnly: false
            },
            history: [
                {name: "WORKSPACE_OPEN_CONTEXT"},
                {name: "WORKSPACE_SET_ACTIVE_VIEW"}
            ]
        });

        request.scope.selection.path.push("mutated");
        request.capabilities.views[0].viewId = "mutated";
        request.refs.contextId = "mutated";
        request.stateDigest.title = "Mutated";

        expect(planningContext.scope.selection.path).toEqual(["a"]);
        expect(registeredViews[0].viewId).toBe("visual");
        expect(planningContext.refs.contextId).toBe("ctx-1");
        expect(planningContext.stateDigest.title).toBe("Doc A");
    });

    it("falls back to default scope and normalizes explicit capabilities", () => {
        let builder = new PlanRequestBuilder({
            resolver: {
                resolvePlanningContext() {
                    return null;
                },
                resolveRegisteredViews() {
                    return [{viewId: "visual"}];
                }
            }
        });

        let request = builder.build({
            goal: {
                type: "macro",
                text: "Replay"
            },
            capabilities: {
                intents: ["CUSTOM_INTENT"],
                views: [{viewId: "custom"}],
                readOnly: true
            },
            history: [{name: ""}, {other: true}]
        });

        expect(request.goal).toEqual({
            type: "macro",
            text: "Replay"
        });
        expect(request.scope).toEqual({
            workspace: {
                activeContextId: null,
                activeViewId: null,
                openContextIds: []
            },
            selection: null
        });
        expect(request.refs).toEqual({
            contextId: null,
            resourceRef: null,
            snapshotId: null
        });
        expect(request.stateDigest).toEqual({
            kind: null,
            title: null,
            resourceRef: null,
            source: null,
            menuPath: null,
            contentType: null,
            pluginName: null,
            activeViewId: null,
            snapshotId: null,
            snapshotMessageKey: null
        });
        expect(request.capabilities).toEqual({
            intents: ["CUSTOM_INTENT"],
            views: [{viewId: "custom"}],
            readOnly: true
        });
        expect(request.history).toEqual([]);
    });

});
