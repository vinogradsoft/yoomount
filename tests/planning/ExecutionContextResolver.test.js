import {describe, expect, it, vi} from "vitest";
import ExecutionContextResolver from "../../src/planning/ExecutionContextResolver.js";
import Snapshot from "../../src/components/Snapshot.js";
import {WORKSPACE_HOST_CAPABILITY} from "../../src/planning/WorkspaceCapabilityNames.js";

function createResolverFixture() {
    let hostedMap = new Map();
    let descriptors = [
        {
            contextId: "ctx-1",
            label: "Document A",
            icon: "icon-a",
            tooltip: "Tip A",
            disabled: false,
            dirty: true,
            contextData: {
                resourceRef: "resource:a",
                projectData: {
                    source: "palette",
                    menuPath: "File/A",
                    dndContentType: "plugin-slot",
                    dndPayload: {
                        pluginName: "plugin-a"
                    }
                },
                stateRef: {version: 1},
                documentSessionId: "session-a",
                documentType: "template",
                activeViewId: "visual",
                views: [
                    "visual",
                    {viewId: "source", type: "text"}
                ]
            }
        },
        {
            contextId: "ctx-2",
            label: "Document B",
            tooltip: "Tip B",
            disabled: true,
            dirty: false,
            contextData: {
                resourceRef: "resource:b",
                views: ["preview"]
            }
        }
    ];

    hostedMap.set("ctx-1", {
        getAvailableViews() {
            return [
                {viewId: "visual", providerName: "layout"},
                {viewId: "preview", type: "preview"}
            ];
        },
        getSelection() {
            return {path: ["root", "item-1"]};
        },
        isDirty() {
            return false;
        }
    });

    hostedMap.set("ctx-2", {
        getResourceRef() {
            return "resource:b-hosted";
        },
        getProjectData() {
            return {source: "hosted"};
        },
        getSessionId() {
            return "session-b";
        },
        getDocumentType() {
            return "document-b";
        },
        getActiveViewId() {
            return "source";
        },
        getAvailableViews() {
            return ["source", "preview"];
        },
        getSelection() {
            return {cursor: 4};
        }
    });

    let historyRuntime = {
        getCurrentContextId() {
            return "ctx-1";
        },
        getCurrentSnapshot() {
            return new Snapshot(1700000000000, {
                kind: "workspace-document",
                title: "Snapshot A",
                resourceRef: "resource:a-snapshot",
                meta: {
                    source: "snapshot",
                    menuPath: "Snapshot/A",
                    contentType: "json",
                    pluginName: "plugin-snapshot"
                }
            }, "capture-a");
        }
    };

    let workspaceHost = {
        getSnapshotHistoryRuntime() {
            return historyRuntime;
        },
        getContextDescriptors() {
            return descriptors;
        },
        getActiveContextId() {
            return "ctx-1";
        },
        getContextApi(contextId) {
            return {
                getContextComponent() {
                    return hostedMap.get(contextId) || null;
                }
            };
        },
        getEditorViews() {
            return [
                {viewId: "visual", providerName: "global"},
                {viewId: "diff", type: "compare"}
            ];
        }
    };

    return new ExecutionContextResolver({
        workspaceHost: workspaceHost
    });
}

describe("ExecutionContextResolver", () => {

    it("resolves workspace host through a configured capability query", () => {
        let workspaceHost = {id: "right-workspace"};
        let capabilityResolver = {
            resolve: vi.fn(() => ({
                api: workspaceHost
            }))
        };
        let resolver = new ExecutionContextResolver({
            capabilityResolver: capabilityResolver,
            workspaceHostCapabilityQuery: {
                room: "workspace.right",
                preferInstanceId: "rightWorkspace"
            }
        });

        expect(resolver.resolveWorkspaceHost()).toBe(workspaceHost);
        expect(capabilityResolver.resolve).toHaveBeenCalledWith(WORKSPACE_HOST_CAPABILITY, {
            scope: "global",
            room: "workspace.right",
            preferInstanceId: "rightWorkspace"
        });
    });

    it("resolves context details from descriptors, hosted components and snapshot history", () => {
        let resolver = createResolverFixture();

        expect(resolver.resolveContext()).toEqual({
            id: "ctx-1",
            label: "Document A",
            icon: "icon-a",
            tooltip: "Tip A",
            resourceRef: "resource:a",
            projectData: {
                source: "palette",
                menuPath: "File/A",
                dndContentType: "plugin-slot",
                dndPayload: {
                    pluginName: "plugin-a"
                }
            },
            stateRef: {version: 1},
            documentSessionId: "session-a",
            documentType: "template",
            activeViewId: "visual",
            disabled: false,
            dirty: true
        });

        expect(resolver.resolveSnapshotMeta()).toEqual({
            snapshotId: "1700000000000",
            snapshotTime: 1700000000000,
            messageKey: "capture-a",
            state: {
                kind: "workspace-document",
                title: "Snapshot A",
                resourceRef: "resource:a-snapshot",
                meta: {
                    source: "snapshot",
                    menuPath: "Snapshot/A",
                    contentType: "json",
                    pluginName: "plugin-snapshot"
                }
            }
        });
    });

    it("resolves registered views from global, descriptor and hosted sources without duplicates", () => {
        let resolver = createResolverFixture();

        expect(resolver.resolveRegisteredViews()).toEqual([
            {viewId: "visual", type: null, providerName: "global"},
            {viewId: "diff", type: "compare", providerName: null},
            {viewId: "source", type: "text", providerName: null},
            {viewId: "preview", type: null, providerName: null}
        ]);
    });

    it("prefers hosted planning descriptors over legacy hosted method probes", () => {
        let hosted = {
            getPlanningContextDescriptor() {
                return {
                    resourceRef: "resource:descriptor",
                    projectData: {
                        source: "planning-descriptor"
                    },
                    stateRef: {
                        version: 2
                    },
                    documentSessionId: "session-descriptor",
                    documentType: "markdown",
                    activeViewId: "outline",
                    views: [
                        {viewId: "outline", type: "tree"},
                        "preview"
                    ],
                    selection: {
                        path: ["section", "intro"]
                    },
                    dirty: true
                };
            },
            getResourceRef() {
                return "resource:legacy";
            },
            getProjectData() {
                return {
                    source: "legacy"
                };
            },
            getActiveViewId() {
                return "legacy-view";
            },
            getAvailableViews() {
                return ["legacy-view"];
            },
            getSelection() {
                return {
                    legacy: true
                };
            }
        };
        let resolver = new ExecutionContextResolver({
            workspaceHost: {
                getContextDescriptors() {
                    return [{
                        contextId: "ctx-descriptor",
                        label: "Descriptor Context",
                        contextData: {}
                    }];
                },
                getActiveContextId() {
                    return "ctx-descriptor";
                },
                getContextComponent() {
                    return hosted;
                }
            }
        });

        expect(resolver.resolveContext()).toMatchObject({
            id: "ctx-descriptor",
            resourceRef: "resource:descriptor",
            projectData: {
                source: "planning-descriptor"
            },
            stateRef: {
                version: 2
            },
            documentSessionId: "session-descriptor",
            documentType: "markdown",
            activeViewId: "outline",
            dirty: true
        });
        expect(resolver.resolveRegisteredViews()).toEqual([
            {viewId: "outline", type: "tree", providerName: null},
            {viewId: "preview", type: null, providerName: null},
            {viewId: "legacy-view", type: null, providerName: null}
        ]);
        expect(resolver.resolveEditorState()).toEqual({
            contextId: "ctx-descriptor",
            activeViewId: "outline",
            selection: {
                path: ["section", "intro"]
            },
            draftDirty: true
        });
    });

    it("builds a planning context from current selection, state digest and editor state", () => {
        let resolver = createResolverFixture();

        expect(resolver.resolvePlanningContext()).toEqual({
            contextId: "ctx-1",
            context: {
                id: "ctx-1",
                label: "Document A",
                icon: "icon-a",
                tooltip: "Tip A",
                resourceRef: "resource:a",
                projectData: {
                    source: "palette",
                    menuPath: "File/A",
                    dndContentType: "plugin-slot",
                    dndPayload: {
                        pluginName: "plugin-a"
                    }
                },
                stateRef: {version: 1},
                documentSessionId: "session-a",
                documentType: "template",
                activeViewId: "visual",
                disabled: false,
                dirty: true
            },
            refs: {
                contextId: "ctx-1",
                resourceRef: "resource:a",
                snapshotId: "1700000000000"
            },
            scope: {
                workspace: {
                    activeContextId: "ctx-1",
                    activeViewId: "visual",
                    openContextIds: ["ctx-1", "ctx-2"]
                },
                selection: {path: ["root", "item-1"]}
            },
            stateDigest: {
                kind: "workspace-document",
                title: "Snapshot A",
                resourceRef: "resource:a-snapshot",
                source: "snapshot",
                menuPath: "Snapshot/A",
                contentType: "json",
                pluginName: "plugin-snapshot",
                activeViewId: "visual",
                snapshotId: "1700000000000",
                snapshotMessageKey: "capture-a"
            },
            editorState: {
                contextId: "ctx-1",
                activeViewId: "visual",
                selection: {path: ["root", "item-1"]},
                draftDirty: true
            },
            snapshotMeta: {
                snapshotId: "1700000000000",
                snapshotTime: 1700000000000,
                messageKey: "capture-a"
            }
        });
    });

});
