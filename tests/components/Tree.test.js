// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Tree from "../../src/components/Tree.js";
import {
    TREE_SELECT_NODE,
    TREE_TOGGLE_NODE,
    TREE_UPDATE_NODE
} from "../../src/components/TreeIntentNames.js";

function createComponentTestEnvironment(config) {
    return {
        getDefinition() {
            return config;
        }
    };
}

function getNodeElements(tree) {
    return Array.from(tree.getHtml().get().querySelectorAll('[data-ym-role="tree-node"]'));
}

describe("Tree", () => {

    it("keeps node state in the model and renders visible DOM nodes without child components", () => {
        let tree = new Tree({
            nodes: [{
                id: "root",
                label: "Root",
                icon: "R",
                expanded: true,
                children: [{
                    id: "child",
                    label: "Child"
                }]
            }]
        });

        expect(tree.getVisibleNodeDescriptors()).toMatchObject([{
            id: "root",
            label: "Root",
            icon: "R",
            depth: 0,
            parentId: null,
            expandable: true,
            expanded: true,
            selected: false
        }, {
            id: "child",
            label: "Child",
            depth: 1,
            parentId: "root",
            expandable: false,
            selected: false
        }]);
        expect(getNodeElements(tree).map((element) => element.getAttribute("data-ym-tree-node-id")))
            .toEqual(["root", "child"]);
        expect(tree.getChildComponents()).toEqual([]);
    });

    it("selects, expands, collapses, inserts, and updates nodes through root api by stable ids", () => {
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

        expect(tree.getVisibleNodeDescriptors().map((node) => node.id)).toEqual(["root"]);
        expect(tree.expandNodeById("root")).toBe(true);
        expect(tree.getVisibleNodeDescriptors().map((node) => node.id)).toEqual(["root", "child"]);
        expect(tree.selectNodeById("child")).toBe(true);
        expect(tree.getSelectedNodeId()).toBe("child");
        expect(tree.addNode("root", {
            id: "second",
            label: "Second"
        })).toBe(true);
        expect(tree.getVisibleNodeDescriptors().map((node) => node.id)).toEqual(["root", "child", "second"]);
        expect(tree.updateNodeById("child", {
            label: "Child checked",
            icon: "*",
            data: {
                checked: true
            }
        })).toBe(true);
        expect(tree.getNodeDescriptorById("child")).toMatchObject({
            id: "child",
            label: "Child checked",
            icon: "*",
            data: {
                checked: true
            }
        });
        expect(tree.collapseNodeById("root")).toBe(true);
        expect(tree.getVisibleNodeDescriptors().map((node) => node.id)).toEqual(["root"]);
        expect(tree.getNodeDescriptorById("child")).toMatchObject({
            id: "child",
            selected: true
        });
        expect(tree.updateNodeById("child", {
            disabled: true
        })).toBe(true);
        expect(tree.getSelectedNodeId()).toBe(null);
        expect(tree.updateNodeById("child", {
            id: "renamed-child"
        })).toBe(false);
        expect(tree.updateNodeById("missing", {
            label: "Missing"
        })).toBe(false);
    });

    it("does not select disabled nodes", () => {
        let tree = new Tree({
            nodes: [{
                id: "root",
                label: "Root",
                disabled: true
            }]
        });

        expect(tree.selectNodeById("root")).toBe(false);
        expect(tree.getSelectedNodeId()).toBe(null);
        expect(getNodeElements(tree)[0].getAttribute("data-ym-state-disabled")).toBe("true");
    });

    it("delegates UI node clicks through request apis", () => {
        let tree = new Tree({
            nodes: [{
                id: "root",
                label: "Root",
                expanded: true,
                children: [{
                    id: "child",
                    label: "Child"
                }]
            }]
        });
        let requestSelectNode = vi.spyOn(tree, "requestSelectNode").mockReturnValue(true);
        let requestToggleNode = vi.spyOn(tree, "requestToggleNode").mockReturnValue(true);

        tree.getUI().installDomListeners(tree);
        getNodeElements(tree)[1].dispatchEvent(new MouseEvent("click", {
            bubbles: true
        }));
        let toggle = getNodeElements(tree)[0].querySelector('[data-ym-role="tree-node-toggle"]');
        toggle.dispatchEvent(new MouseEvent("click", {
            bubbles: true,
            cancelable: true
        }));
        tree.getUI().uninstallDomListeners(tree);

        expect(requestSelectNode).toHaveBeenCalledWith("child");
        expect(requestToggleNode).toHaveBeenCalledWith("root");
    });

    it("supports lightweight node renderers and update callbacks without making rows components", () => {
        let tree = new Tree({
            nodes: [{
                id: "root",
                label: "Root",
                data: {
                    checked: false
                }
            }]
        });
        let rendererContext = null;
        let requestUpdateNode = vi.spyOn(tree, "requestUpdateNode");

        tree.setNodeRenderer((node, context) => {
            rendererContext = context;
            let label = context.document.createElement("label");
            label.setAttribute("data-rendered-id", node.id);
            let checkbox = context.document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = node.data != null && node.data.checked === true;
            checkbox.addEventListener("change", () => {
                context.updateNode({
                    data: {
                        checked: checkbox.checked
                    }
                });
            });
            label.appendChild(checkbox);
            label.append(node.label.toUpperCase());
            return label;
        });

        expect(tree.getHtml().get().querySelector("[data-rendered-id='root']").textContent).toBe("ROOT");
        let checkbox = tree.getHtml().get().querySelector("[data-rendered-id='root'] input");
        checkbox.checked = true;
        checkbox.dispatchEvent(new Event("change", {
            bubbles: true
        }));

        expect(rendererContext.component).toBe(tree);
        expect(rendererContext.node.id).toBe("root");
        expect(rendererContext.index).toBe(0);
        expect(rendererContext.getNodeDescriptor()).toMatchObject({
            id: "root",
            data: {
                checked: true
            }
        });
        expect(requestUpdateNode).toHaveBeenCalledWith("root", {
            data: {
                checked: true
            }
        });
        expect(tree.getNodeDescriptorById("root").data).toEqual({
            checked: true
        });
        expect(tree.getHtml().get().querySelector("[data-rendered-id='root'] input").checked).toBe(true);
        expect(tree.getChildComponents()).toEqual([]);
    });

    it("requests semantic commands when a sender is available", () => {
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
        let sender = {
            sendMessage: vi.fn()
        };

        tree.setRuntimeContract({
            pluginId: "Tree",
            instanceId: "projectTree",
            room: "workspace.tree"
        });
        tree.setSender(sender);

        expect(tree.requestSelectNode("root")).toBe(true);
        expect(tree.requestToggleNode("root")).toBe(true);
        expect(tree.requestUpdateNode("root", {
            data: {
                checked: true
            }
        })).toBe(true);
        expect(sender.sendMessage).toHaveBeenNthCalledWith(1, {
            head: "job",
            body: {
                name: TREE_SELECT_NODE,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "Tree",
                        instanceId: "projectTree"
                    },
                    nodeId: "root"
                },
                family: "command",
                room: "workspace.tree",
                semantic: "semantic",
                transient: false
            }
        });
        expect(sender.sendMessage).toHaveBeenNthCalledWith(2, {
            head: "job",
            body: {
                name: TREE_TOGGLE_NODE,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "Tree",
                        instanceId: "projectTree"
                    },
                    nodeId: "root"
                },
                family: "command",
                room: "workspace.tree",
                semantic: "semantic",
                transient: false
            }
        });
        expect(sender.sendMessage).toHaveBeenNthCalledWith(3, {
            head: "job",
            body: {
                name: TREE_UPDATE_NODE,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "Tree",
                        instanceId: "projectTree"
                    },
                    nodeId: "root",
                    patch: {
                        data: {
                            checked: true
                        }
                    }
                },
                family: "command",
                room: "workspace.tree",
                semantic: "semantic",
                transient: false
            }
        });
        expect(tree.getSelectedNodeId()).toBe(null);
        expect(tree.getNodeDescriptorById("root").data).toBeUndefined();
    });

    it("roundtrips state through runtime config", () => {
        let tree = new Tree({
            state: {
                nodes: [{
                    id: "root",
                    label: "Root",
                    expanded: true,
                    children: [{
                        id: "child",
                        label: "Child"
                    }]
                }],
                selectedNodeId: "child"
            }
        });

        let config = tree.toConfig();
        expect(config).toEqual({
            component: "Tree",
            role: null,
            state: {
                nodes: [{
                    id: "root",
                    label: "Root",
                    expanded: true,
                    children: [{
                        id: "child",
                        label: "Child"
                    }]
                }],
                selectedNodeId: "child"
            }
        });

        let restored = new Tree();
        restored.buildFromEnvironment(createComponentTestEnvironment(config));

        expect(restored.getVisibleNodeDescriptors()).toMatchObject([{
            id: "root",
            label: "Root",
            selected: false,
            expanded: true
        }, {
            id: "child",
            label: "Child",
            selected: true
        }]);
        expect(restored.getSelectedNodeId()).toBe("child");
    });

    it("rejects duplicate node ids instead of making ambiguous selection targets", () => {
        expect(() => new Tree({
            nodes: [{
                id: "root",
                children: [{
                    id: "root"
                }]
            }]
        })).toThrow('Tree node id "root" must be unique');
    });
});
