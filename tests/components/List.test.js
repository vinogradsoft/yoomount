// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import List from "../../src/components/List.js";
import {
    LIST_MOVE_ITEM,
    LIST_SELECT_ITEM
} from "../../src/components/ListIntentNames.js";

function createComponentTestEnvironment(config) {
    return {
        getDefinition() {
            return config;
        }
    };
}

function getItemElements(list) {
    return Array.from(list.getHtml().get().querySelectorAll('[data-ym-role="list-item"]'));
}

describe("List", () => {

    it("keeps item state in the model and renders DOM items without child components", () => {
        let list = new List({
            items: [{
                id: "alpha",
                label: "Alpha",
                icon: "A"
            }, {
                id: "bravo",
                label: "Bravo"
            }]
        });

        expect(list.getItemDescriptors()).toMatchObject([{
            id: "alpha",
            label: "Alpha",
            icon: "A",
            selected: false,
            disabled: false
        }, {
            id: "bravo",
            label: "Bravo",
            selected: false,
            disabled: false
        }]);
        expect(getItemElements(list).map((element) => element.getAttribute("data-ym-list-item-id")))
            .toEqual(["alpha", "bravo"]);
        expect(list.getChildComponents()).toEqual([]);
    });

    it("selects and moves items through root api by stable ids", () => {
        let list = new List({
            items: ["alpha", "bravo", "charlie"]
        });

        expect(list.selectItemById("bravo")).toBe(true);
        expect(list.getSelectedItemId()).toBe("bravo");
        expect(list.moveItemById("alpha", "charlie", "before")).toBe(true);
        expect(list.getItemDescriptors().map((item) => item.id)).toEqual([
            "bravo",
            "alpha",
            "charlie"
        ]);
        expect(list.getSelectedItemId()).toBe("bravo");
        expect(list.moveItemById("missing", "charlie")).toBe(false);
        expect(list.removeItemById("bravo")).toBe(true);
        expect(list.getSelectedItemId()).toBe(null);
    });

    it("does not select disabled items", () => {
        let list = new List({
            items: [{
                id: "alpha",
                label: "Alpha",
                disabled: true
            }]
        });

        expect(list.selectItemById("alpha")).toBe(false);
        expect(list.getSelectedItemId()).toBe(null);
        expect(getItemElements(list)[0].getAttribute("data-ym-state-disabled")).toBe("true");
    });

    it("delegates UI item clicks through the selection request API", () => {
        let list = new List({
            items: ["alpha", "bravo"]
        });
        let requestSelectItem = vi.spyOn(list, "requestSelectItem").mockReturnValue(true);

        list.getUI().installDomListeners(list);
        getItemElements(list)[1].dispatchEvent(new MouseEvent("click", {
            bubbles: true
        }));
        list.getUI().uninstallDomListeners(list);

        expect(requestSelectItem).toHaveBeenCalledWith("bravo");
    });

    it("supports lightweight item renderers without making rows components", () => {
        let list = new List({
            items: [{
                id: "alpha",
                label: "Alpha"
            }]
        });

        list.setItemRenderer((item, context) => {
            let element = context.document.createElement("strong");
            element.setAttribute("data-rendered-id", item.id);
            element.textContent = item.label.toUpperCase();
            return element;
        });

        expect(list.getHtml().get().querySelector("[data-rendered-id='alpha']").textContent).toBe("ALPHA");
    });

    it("requests semantic commands when a sender is available", () => {
        let list = new List({
            items: ["alpha", "bravo", "charlie"]
        });
        let sender = {
            sendMessage: vi.fn()
        };

        list.setRuntimeContract({
            pluginId: "List",
            instanceId: "tasksList",
            room: "workspace.tasks"
        });
        list.setSender(sender);

        expect(list.requestSelectItem("bravo")).toBe(true);
        expect(list.requestMoveItem("alpha", "charlie", "after")).toBe(true);
        expect(sender.sendMessage).toHaveBeenNthCalledWith(1, {
            head: "job",
            body: {
                name: LIST_SELECT_ITEM,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "List",
                        instanceId: "tasksList"
                    },
                    itemId: "bravo"
                },
                family: "command",
                room: "workspace.tasks",
                semantic: "semantic",
                transient: false
            }
        });
        expect(sender.sendMessage).toHaveBeenNthCalledWith(2, {
            head: "job",
            body: {
                name: LIST_MOVE_ITEM,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "List",
                        instanceId: "tasksList"
                    },
                    sourceItemId: "alpha",
                    targetItemId: "charlie",
                    position: "after"
                },
                family: "command",
                room: "workspace.tasks",
                semantic: "semantic",
                transient: false
            }
        });
        expect(list.getSelectedItemId()).toBe(null);
        expect(list.getItemDescriptors().map((item) => item.id)).toEqual(["alpha", "bravo", "charlie"]);
    });

    it("roundtrips state through runtime config", () => {
        let list = new List({
            state: {
                items: [{
                    id: "alpha",
                    label: "Alpha",
                    data: {
                        priority: 1
                    }
                }, {
                    id: "bravo",
                    label: "Bravo"
                }],
                selectedItemId: "alpha"
            }
        });

        let config = list.toConfig();
        expect(config).toEqual({
            component: "List",
            role: null,
            state: {
                items: [{
                    id: "alpha",
                    label: "Alpha",
                    data: {
                        priority: 1
                    }
                }, {
                    id: "bravo",
                    label: "Bravo"
                }],
                selectedItemId: "alpha"
            }
        });

        let restored = new List();
        restored.buildFromEnvironment(createComponentTestEnvironment(config));

        expect(restored.getItemDescriptors()).toMatchObject([{
            id: "alpha",
            label: "Alpha",
            selected: true
        }, {
            id: "bravo",
            label: "Bravo",
            selected: false
        }]);
        expect(restored.getSelectedItemId()).toBe("alpha");
    });

    it("rejects duplicate item ids instead of making ambiguous selection targets", () => {
        expect(() => new List({
            items: ["alpha", "alpha"]
        })).toThrow('List item id "alpha" must be unique');
    });
});
