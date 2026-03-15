// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import TabbedPaneDnDProgram from "../../src/dnd/TabbedPaneDnDProgram.js";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "../../src/dnd/DnDConstants.js";

describe("TabbedPaneDnDProgram", () => {

    it("exposes workspace and tab-end surfaces and opens plugin slots as contexts", () => {
        let openContext = vi.fn(() => ({
            contextId: "ctx-opened"
        }));
        let component = {
            getId() {
                return "pane-1";
            },
            getSelectorOfEditorSpace() {
                return ".editor";
            },
            getSelectorOfTabSpace() {
                return ".tabs";
            },
            getSelectorOfTabEndDropSpace() {
                return ".tab-end";
            },
            openContext
        };
        let program = new TabbedPaneDnDProgram();
        let surfaces = program.getSurfaces(component);

        expect(surfaces.map((surface) => surface.getRole())).toEqual([
            "workspace",
            "tab-strip",
            "tab-end"
        ]);
        expect(surfaces.map((surface) => surface.getGroupId())).toEqual([
            "tabbed-pane:pane-1",
            "tabbed-pane:pane-1",
            "tabbed-pane:pane-1"
        ]);

        let workspaceTarget = surfaces[0].toTargetSpec();
        let accepted = workspaceTarget.accept({
            session: {
                payload: {
                    type: DND_CONTENT_TYPES.PLUGIN_SLOT,
                    data: {
                        pluginId: "alpha-plugin",
                        label: "Alpha"
                    }
                }
            }
        });
        let dropped = workspaceTarget.drop({
            session: {
                payload: {
                    type: DND_CONTENT_TYPES.PLUGIN_SLOT,
                    data: {
                        pluginId: "alpha-plugin",
                        label: "Alpha"
                    }
                }
            }
        });

        expect(accepted).toEqual({
            accepted: true,
            effect: DND_EFFECTS.COPY,
            meta: program.createWorkspaceOpenDecisionMeta(component, {
                pluginId: "alpha-plugin",
                label: "Alpha"
            })
        });
        expect(dropped).toEqual({
            accepted: true,
            opened: {
                contextId: "ctx-opened"
            }
        });
        expect(openContext).toHaveBeenCalledWith({
            title: "Alpha",
            contextData: {
                sourceType: DND_CONTENT_TYPES.PLUGIN_SLOT,
                pluginId: "alpha-plugin"
            },
            select: true
        });
    });

    it("delegates tab-end drops to the tab container reorder owner and adds preview metadata", () => {
        let acceptResolvedDrop = vi.fn(() => ({
            accepted: true,
            effect: DND_EFFECTS.MOVE,
            meta: {
                preview: {
                    mode: "inline-source-clone"
                }
            }
        }));
        let dropResolved = vi.fn(() => ({
            moved: true,
            sourceContextId: "ctx-a",
            targetContextId: "ctx-c",
            position: "end"
        }));
        let component = {
            getId() {
                return "pane-1";
            },
            getSelectorOfEditorSpace() {
                return ".editor";
            },
            getSelectorOfTabSpace() {
                return ".tabs";
            },
            getSelectorOfTabEndDropSpace() {
                return ".tab-end";
            },
            getTabContainer() {
                return {
                    getTabDnDBehavior() {
                        return {
                            acceptResolvedDrop,
                            dropResolved
                        };
                    }
                };
            }
        };
        let program = new TabbedPaneDnDProgram();
        let tabEndTarget = program.getSurfaces(component)[2].toTargetSpec();
        let session = {
            id: "session-1",
            payload: {
                type: DND_CONTENT_TYPES.TAB_CONTEXT,
                data: {
                    contextId: "ctx-a"
                }
            }
        };

        expect(tabEndTarget.accept({session})).toEqual({
            accepted: true,
            effect: DND_EFFECTS.MOVE,
            meta: {
                preview: {
                    mode: "inline-source-clone"
                }
            }
        });
        expect(tabEndTarget.drop({session})).toEqual({
            accepted: true,
            moved: true,
            result: {
                moved: true,
                sourceContextId: "ctx-a",
                targetContextId: "ctx-c",
                position: "end"
            }
        });
        expect(acceptResolvedDrop).toHaveBeenCalledWith(session, {
            position: "end",
            targetId: "tabbed-pane:pane-1:tab-end",
            targetContextId: null
        });
        expect(dropResolved).toHaveBeenCalledWith(session, {
            position: "end",
            targetId: "tabbed-pane:pane-1:tab-end",
            targetContextId: null
        });
    });

    it("builds selective tab reorder feedback metadata", () => {
        let program = new TabbedPaneDnDProgram();
        let component = {
            getId() {
                return "pane-1";
            }
        };

        expect(program.createTabReorderDecisionMeta(component, {
            targetId: "tab-target:ctx-b",
            position: "before"
        })).toEqual({
            feedback: {
                bodyTarget: "tab-target:ctx-b",
                targets: [
                    {
                        selector: '[data-ym-dnd-preview="true"].cmln-dnd-tab-reorder-preview',
                        state: "accept",
                        over: true,
                        variant: "tab-reorder-target"
                    },
                    {
                        id: "tabbed-pane:pane-1:workspace",
                        state: "accept",
                        over: false,
                        variant: "workspace-outline"
                    }
                ]
            },
            preview: {
                mode: "inline-source-clone",
                targetId: "tab-target:ctx-b",
                insert: "before-target",
                className: "cmln-dnd-inline-preview cmln-dnd-tab-preview cmln-dnd-tab-reorder-preview",
                anchorClosestRole: "tab-root",
                hideSourceInFlow: true
            }
        });
    });

    it("builds end-of-strip preview inside tabs list", () => {
        let program = new TabbedPaneDnDProgram();
        let component = {
            getId() {
                return "pane-1";
            }
        };

        expect(program.createTabReorderDecisionMeta(component, {
            targetId: "tabbed-pane:pane-1:tab-end",
            position: "end"
        })).toEqual({
            feedback: {
                bodyTarget: "tabbed-pane:pane-1:tab-end",
                targets: [
                    {
                        selector: '[data-ym-dnd-preview="true"].cmln-dnd-tab-reorder-preview',
                        state: "accept",
                        over: true,
                        variant: "tab-end-target"
                    },
                    {
                        id: "tabbed-pane:pane-1:workspace",
                        state: "accept",
                        over: false,
                        variant: "workspace-outline"
                    }
                ]
            },
            preview: {
                mode: "inline-source-clone",
                targetId: "tabbed-pane:pane-1:tab-strip",
                insert: "append-to-target",
                scrollIntoView: "end",
                className: "cmln-dnd-inline-preview cmln-dnd-tab-preview cmln-dnd-tab-reorder-preview",
                hideSourceInFlow: true
            }
        });
    });

    it("resolves strip placement against sibling tab geometry", () => {
        document.body.innerHTML = [
            '<div data-ym-role="tabs-list">',
            '  <div id="ctx-a"></div>',
            '  <div id="ctx-b"></div>',
            '  <div id="ctx-c"></div>',
            '</div>'
        ].join("");

        let ctxA = document.getElementById("ctx-a");
        let ctxB = document.getElementById("ctx-b");
        let ctxC = document.getElementById("ctx-c");
        ctxA.getBoundingClientRect = () => ({left: 0, width: 100});
        ctxB.getBoundingClientRect = () => ({left: 100, width: 100});
        ctxC.getBoundingClientRect = () => ({left: 200, width: 100});

        let component = {
            getId() {
                return "pane-1";
            },
            getTabContainer() {
                return {
                    getTabs() {
                        return [
                            {getId() { return "ctx-a"; }},
                            {getId() { return "ctx-b"; }},
                            {getId() { return "ctx-c"; }}
                        ];
                    }
                };
            }
        };
        let session = {
            payload: {
                type: DND_CONTENT_TYPES.TAB_CONTEXT,
                data: {
                    contextId: "ctx-a"
                }
            }
        };
        let program = new TabbedPaneDnDProgram();

        expect(program.resolveStripDropPlacement(component, session, {
            domEvent: {clientX: 120}
        })).toEqual({
            position: "before",
            targetId: "tab-target:ctx-b",
            targetContextId: "ctx-b"
        });

        expect(program.resolveStripDropPlacement(component, session, {
            domEvent: {clientX: 500}
        })).toEqual({
            position: "end",
            targetId: "tabbed-pane:pane-1:tab-end",
            targetContextId: null
        });
    });

    it("applies direction-aware thresholds for strip placement", () => {
        document.body.innerHTML = [
            '<div data-ym-role="tabs-list">',
            '  <div id="ctx-a"></div>',
            '  <div id="ctx-b"></div>',
            '  <div id="ctx-c"></div>',
            '</div>'
        ].join("");

        let ctxA = document.getElementById("ctx-a");
        let ctxB = document.getElementById("ctx-b");
        let ctxC = document.getElementById("ctx-c");
        ctxA.getBoundingClientRect = () => ({left: 0, width: 100});
        ctxB.getBoundingClientRect = () => ({left: 100, width: 100});
        ctxC.getBoundingClientRect = () => ({left: 200, width: 100});

        let component = {
            getId() {
                return "pane-1";
            },
            getTabContainer() {
                return {
                    getTabs() {
                        return [
                            {getId() { return "ctx-a"; }},
                            {getId() { return "ctx-b"; }},
                            {getId() { return "ctx-c"; }}
                        ];
                    }
                };
            }
        };
        let session = {
            id: "session-2",
            payload: {
                type: DND_CONTENT_TYPES.TAB_CONTEXT,
                data: {
                    contextId: "ctx-a"
                }
            }
        };
        let program = new TabbedPaneDnDProgram();

        expect(program.resolveStripDropPlacement(component, session, {
            domEvent: {clientX: 120}
        })).toEqual({
            position: "before",
            targetId: "tab-target:ctx-b",
            targetContextId: "ctx-b"
        });

        expect(program.resolveStripDropPlacement(component, session, {
            domEvent: {clientX: 160}
        })).toEqual({
            position: "before",
            targetId: "tab-target:ctx-c",
            targetContextId: "ctx-c"
        });

        let reverseSession = {
            id: "session-3",
            payload: {
                type: DND_CONTENT_TYPES.TAB_CONTEXT,
                data: {
                    contextId: "ctx-a"
                }
            }
        };

        expect(program.resolveStripDropPlacement(component, reverseSession, {
            domEvent: {clientX: 260}
        })).toEqual({
            position: "end",
            targetId: "tabbed-pane:pane-1:tab-end",
            targetContextId: null
        });

        expect(program.resolveStripDropPlacement(component, reverseSession, {
            domEvent: {clientX: 160}
        })).toEqual({
            position: "before",
            targetId: "tab-target:ctx-c",
            targetContextId: "ctx-c"
        });

        expect(program.resolveStripDropPlacement(component, reverseSession, {
            domEvent: {clientX: 120}
        })).toEqual({
            position: "before",
            targetId: "tab-target:ctx-b",
            targetContextId: "ctx-b"
        });
    });

    it("builds composite workspace-open preview metadata", () => {
        let program = new TabbedPaneDnDProgram();
        let component = {
            getId() {
                return "pane-1";
            }
        };
        let meta = program.createWorkspaceOpenDecisionMeta(component, {
            pluginId: "alpha-plugin",
            label: "Alpha"
        });

        expect(meta.feedback).toEqual({
            bodyTarget: "tabbed-pane:pane-1:workspace",
            targets: [
                {
                    id: "tabbed-pane:pane-1:workspace",
                    state: "accept",
                    over: true,
                    variant: "workspace-open"
                },
                {
                    id: "tabbed-pane:pane-1:tab-end",
                    state: "accept",
                    over: false,
                    variant: "tab-end-target"
                }
            ]
        });

        expect(meta.preview).toEqual({
            mode: "composite",
            items: [
                {
                    mode: "html-fragment",
                    targetId: "tabbed-pane:pane-1:tab-strip",
                    insert: "append-to-target",
                    scrollIntoView: "end",
                    className: "cmln-dnd-inline-preview cmln-dnd-tab-preview cmln-dnd-workspace-tab-preview",
                    html: expect.any(String)
                },
                {
                    mode: "html-fragment",
                    targetId: "tabbed-pane:pane-1:workspace",
                    insert: "append-to-target",
                    className: "cmln-dnd-workspace-drop-preview",
                    html: '<div class="cmln-dnd-workspace-placeholder-card">    <div class="cmln-dnd-workspace-placeholder-eyebrow">Open in workspace</div>    <div class="cmln-dnd-workspace-placeholder-title">Alpha</div>    <div class="cmln-dnd-workspace-placeholder-note">Drop to create a new tab and mount its content here.</div></div>'
                }
            ]
        });
        expect(meta.preview.items[0].html).toContain('data-ym-role="tab-title"');
        expect(meta.preview.items[0].html).toContain("Alpha");
        expect(meta.preview.items[0].html).toContain('cmln-tab');
    });

});
