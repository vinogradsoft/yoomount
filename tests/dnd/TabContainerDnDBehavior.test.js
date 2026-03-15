import {describe, expect, it, vi} from "vitest";
import TabContainerDnDBehavior from "../../src/dnd/TabContainerDnDBehavior.js";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "../../src/dnd/DnDConstants.js";

function createTab(label) {
    return {
        getId() {
            return label.toLowerCase();
        },
        getLabel() {
            return label;
        }
    };
}

describe("TabContainerDnDBehavior", () => {

    it("merges configured source and target specs with canonical defaults", () => {
        let behavior = new TabContainerDnDBehavior({
            getId() {
                return "container-1";
            },
            getParent() {
                return {
                    getId() {
                        return "pane-1";
                    }
                };
            }
        });

        behavior.setTabSourceSpec("ctx-1", () => ({
            allowedEffects: [],
            meta: {custom: true}
        }));
        behavior.setTabTargetSpec("ctx-1", {
            id: "",
            groupId: "",
            role: "",
            meta: {drop: true}
        });

        let source = behavior.createSourceSpec("ctx-1", createTab("Alpha"));
        let target = behavior.createTargetSpec("ctx-1", createTab("Alpha"));

        expect(source.id).toBe("tab:ctx-1");
        expect(source.type).toBe(DND_CONTENT_TYPES.TAB_CONTEXT);
        expect(source.allowedEffects).toEqual([DND_EFFECTS.MOVE]);
        expect(source.meta).toEqual({custom: true});
        expect(source.feedbackLabel()).toBe("Tab: Alpha");
        expect(source.createPayload()).toEqual({
            type: DND_CONTENT_TYPES.TAB_CONTEXT,
            data: {
                contextId: "ctx-1",
                label: "Alpha"
            }
        });

        expect(target.id).toBe("tab-target:ctx-1");
        expect(target.groupId).toBe("tabbed-pane:pane-1");
        expect(target.role).toBe("tab-before");
        expect(target.meta).toEqual({drop: true});
        expect(target.feedbackLabel()).toBe("Insert before: Alpha");
    });

    it("routes tab reorder through owner-backed tab targets", () => {
        let tabContainer = {
            getParent() {
                return {
                    getId() {
                        return "pane-1";
                    },
                    getDnDCoordinator() {
                        return {
                            createTabReorderDecisionMeta(component, {targetId, position}) {
                                return {
                                    feedback: {
                                        bodyTarget: targetId,
                                        targets: []
                                    },
                                    preview: {
                                        mode: "inline-source-clone",
                                        targetId,
                                        position
                                    }
                                };
                            }
                        };
                    }
                };
            },
            moveTabById: vi.fn(() => true),
            selectTabById: vi.fn()
        };
        let behavior = new TabContainerDnDBehavior(tabContainer);
        let target = behavior.createTargetSpec("ctx-target", createTab("Target"));

        expect(target.accept({
            session: {
                payload: {
                    type: DND_CONTENT_TYPES.TAB_CONTEXT,
                    data: {
                        contextId: "ctx-source"
                    }
                }
            }
        })).toMatchObject({
            accepted: true,
            effect: DND_EFFECTS.MOVE
        });

        expect(target.drop({
            session: {
                payload: {
                    type: DND_CONTENT_TYPES.TAB_CONTEXT,
                    data: {
                        contextId: "ctx-source"
                    }
                }
            }
        })).toEqual({
            moved: true,
            sourceContextId: "ctx-source",
            targetContextId: "ctx-target",
            position: "before"
        });
        expect(tabContainer.moveTabById).toHaveBeenCalledWith("ctx-source", "ctx-target", "before");
        expect(tabContainer.selectTabById).toHaveBeenCalledWith("ctx-source");
    });

    it("uses strip-level live placement when hovered tab target is no longer the real insertion point", () => {
        let resolveStripDropPlacement = vi.fn(() => ({
            targetContextId: "ctx-next",
            position: "before",
            targetId: "tab-target:ctx-next"
        }));
        let tabContainer = {
            getParent() {
                return {
                    getId() {
                        return "pane-1";
                    },
                    getDnDCoordinator() {
                        return {
                            resolveStripDropPlacement,
                            createTabReorderDecisionMeta(component, {targetId, position}) {
                                return {
                                    feedback: {
                                        bodyTarget: targetId,
                                        targets: []
                                    },
                                    preview: {
                                        mode: "inline-source-clone",
                                        targetId,
                                        position
                                    }
                                };
                            }
                        };
                    }
                };
            },
            moveTabById: vi.fn(() => true),
            selectTabById: vi.fn()
        };
        let behavior = new TabContainerDnDBehavior(tabContainer);
        let target = behavior.createTargetSpec("ctx-hovered", createTab("Hovered"));
        let session = {
            id: "session-1",
            payload: {
                type: DND_CONTENT_TYPES.TAB_CONTEXT,
                data: {
                    contextId: "ctx-source"
                }
            }
        };

        expect(target.accept({
            session,
            data: {
                domEvent: {clientX: 140}
            }
        })).toMatchObject({
            accepted: true,
            effect: DND_EFFECTS.MOVE
        });

        expect(target.drop({
            session,
            data: {
                domEvent: {clientX: 140}
            }
        })).toEqual({
            moved: true,
            sourceContextId: "ctx-source",
            targetContextId: "ctx-next",
            position: "before"
        });

        expect(resolveStripDropPlacement).toHaveBeenCalled();
        expect(tabContainer.moveTabById).toHaveBeenCalledWith("ctx-source", "ctx-next", "before");
    });

    it("rejects unsupported drops, same-source drops and unavailable targets", () => {
        let unavailable = new TabContainerDnDBehavior({});
        let unavailableTarget = unavailable.createTargetSpec("ctx-1", createTab("Alpha"));
        let standard = new TabContainerDnDBehavior({
            moveTabById: vi.fn(() => false),
            selectTabById: vi.fn()
        });
        let target = standard.createTargetSpec("ctx-1", createTab("Alpha"));

        expect(target.accept({session: {payload: {type: "plugin-slot"}}})).toEqual({
            accepted: false,
            reason: "unsupported-type"
        });
        expect(target.accept({
            session: {
                payload: {
                    type: DND_CONTENT_TYPES.TAB_CONTEXT,
                    data: {
                        contextId: "ctx-1"
                    }
                }
            }
        })).toEqual({
            accepted: false,
            reason: "same-source"
        });
        expect(unavailableTarget.accept({
            session: {
                payload: {
                    type: DND_CONTENT_TYPES.TAB_CONTEXT,
                    data: {
                        contextId: "ctx-2"
                    }
                }
            }
        })).toEqual({
            accepted: false,
            reason: "target-unavailable"
        });
    });

    it("accepts and drops tab reorders onto the strip end through the container owner", () => {
        let tabContainer = {
            getTabs() {
                return [
                    createTab("Alpha"),
                    createTab("Beta"),
                    {
                        getId() {
                            return "ctx-last";
                        },
                        getLabel() {
                            return "Gamma";
                        }
                    }
                ];
            },
            moveTabById: vi.fn(() => true),
            selectTabById: vi.fn()
        };
        let behavior = new TabContainerDnDBehavior(tabContainer);
        let session = {
            payload: {
                type: DND_CONTENT_TYPES.TAB_CONTEXT,
                data: {
                    contextId: "ctx-source"
                }
            }
        };

        expect(behavior.acceptContainerDrop(session, {position: "end"})).toMatchObject({
            accepted: true,
            effect: DND_EFFECTS.MOVE
        });
        expect(behavior.dropContainer(session, {position: "end"})).toEqual({
            moved: true,
            sourceContextId: "ctx-source",
            targetContextId: "ctx-last",
            position: "end"
        });
        expect(tabContainer.moveTabById).toHaveBeenCalledWith("ctx-source", "ctx-last", "after");
        expect(tabContainer.selectTabById).toHaveBeenCalledWith("ctx-source");
    });

});
