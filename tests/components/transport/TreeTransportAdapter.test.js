// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Tree from "../../../src/components/Tree.js";
import {
    resolveTreeIntentDescriptor,
    TREE_INTENT_FAMILY,
    TREE_SELECT_NODE,
    TREE_TOGGLE_NODE,
    TREE_UPDATE_NODE
} from "../../../src/components/TreeIntentNames.js";
import TreeTransportAdapter from "../../../src/components/transport/TreeTransportAdapter.js";

describe("TreeTransportAdapter", () => {

    it("declares tree operations as semantic commands", () => {
        [
            TREE_SELECT_NODE,
            TREE_TOGGLE_NODE,
            TREE_UPDATE_NODE
        ].forEach((name) => {
            expect(resolveTreeIntentDescriptor(name)).toEqual({
                family: TREE_INTENT_FAMILY,
                semantic: "semantic",
                transient: false,
                recordable: true,
                replayable: true
            });
        });

        let adapter = new TreeTransportAdapter(new Tree());
        [
            TREE_SELECT_NODE,
            TREE_TOGGLE_NODE,
            TREE_UPDATE_NODE
        ].forEach((name) => {
            expect(adapter.getTransportMessageDescriptors().accept[name]).toMatchObject({
                family: "command",
                semantic: "semantic",
                transient: false,
                recordable: true,
                replayable: true
            });
        });
    });

    it("selects, toggles, and updates nodes through the root api", () => {
        let tree = new Tree({
            nodes: [{
                id: "root",
                label: "Root",
                children: [{
                    id: "child",
                    label: "Child"
                }]
            }]
        });
        let adapter = new TreeTransportAdapter(tree);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[TREE_SELECT_NODE]({
            meta: {
                nodeId: "root"
            }
        })).toBe(true);
        expect(tree.getSelectedNodeId()).toBe("root");

        expect(handlers[TREE_TOGGLE_NODE]({
            meta: {
                nodeId: "root"
            }
        })).toBe(true);
        expect(tree.getVisibleNodeDescriptors().map((node) => node.id)).toEqual(["root", "child"]);

        expect(handlers[TREE_UPDATE_NODE]({
            meta: {
                nodeId: "child",
                patch: {
                    label: "Child checked",
                    data: {
                        checked: true
                    }
                }
            }
        })).toBe(true);
        expect(tree.getNodeDescriptorById("child")).toMatchObject({
            label: "Child checked",
            data: {
                checked: true
            }
        });

        expect(handlers[TREE_SELECT_NODE]({
            meta: {
                nodeId: "missing"
            }
        })).toBe(false);
        expect(handlers[TREE_TOGGLE_NODE]({
            meta: {
                nodeId: "missing"
            }
        })).toBe(false);
        expect(handlers[TREE_UPDATE_NODE]({
            meta: {
                nodeId: "missing",
                patch: {
                    label: "Missing"
                }
            }
        })).toBe(false);
    });

    it("rejects non-canonical intent payload locations", () => {
        let tree = new Tree({
            nodes: [{
                id: "root",
                label: "Root",
                children: [{
                    id: "child",
                    label: "Child"
                }]
            }]
        });
        let adapter = new TreeTransportAdapter(tree);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[TREE_SELECT_NODE]({
            payload: {
                nodeId: "root"
            }
        })).toBe(false);
        expect(handlers[TREE_SELECT_NODE]({
            nodeId: "root"
        })).toBe(false);
        expect(handlers[TREE_TOGGLE_NODE]({
            payload: {
                nodeId: "root"
            }
        })).toBe(false);
        expect(handlers[TREE_TOGGLE_NODE]({
            nodeId: "root"
        })).toBe(false);
        expect(handlers[TREE_UPDATE_NODE]({
            payload: {
                nodeId: "root",
                patch: {
                    label: "Root"
                }
            }
        })).toBe(false);
        expect(handlers[TREE_UPDATE_NODE]({
            nodeId: "root",
            patch: {
                label: "Root"
            }
        })).toBe(false);
        expect(tree.getSelectedNodeId()).toBe(null);
        expect(tree.getVisibleNodeDescriptors().map((node) => node.id)).toEqual(["root"]);
    });
});
