// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import List from "../../../src/components/List.js";
import {
    LIST_INTENT_FAMILY,
    LIST_MOVE_ITEM,
    LIST_SELECT_ITEM,
    LIST_UPDATE_ITEM,
    resolveListIntentDescriptor
} from "../../../src/components/ListIntentNames.js";
import ListTransportAdapter from "../../../src/components/transport/ListTransportAdapter.js";

describe("ListTransportAdapter", () => {

    it("declares list operations as semantic commands", () => {
        [
            LIST_SELECT_ITEM,
            LIST_MOVE_ITEM,
            LIST_UPDATE_ITEM
        ].forEach((name) => {
            expect(resolveListIntentDescriptor(name)).toEqual({
                family: LIST_INTENT_FAMILY,
                semantic: "semantic",
                transient: false,
                recordable: true,
                replayable: true
            });
        });

        let adapter = new ListTransportAdapter(new List());
        [
            LIST_SELECT_ITEM,
            LIST_MOVE_ITEM,
            LIST_UPDATE_ITEM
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

    it("selects, updates, and moves items through the root api", () => {
        let list = new List({
            items: ["alpha", "bravo", "charlie"]
        });
        let adapter = new ListTransportAdapter(list);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[LIST_SELECT_ITEM]({
            meta: {
                itemId: "bravo"
            }
        })).toBe(true);
        expect(list.getSelectedItemId()).toBe("bravo");

        expect(handlers[LIST_UPDATE_ITEM]({
            meta: {
                itemId: "bravo",
                patch: {
                    label: "Bravo checked",
                    data: {
                        checked: true
                    }
                }
            }
        })).toBe(true);
        expect(list.getItemDescriptorById("bravo")).toMatchObject({
            label: "Bravo checked",
            data: {
                checked: true
            }
        });

        expect(handlers[LIST_MOVE_ITEM]({
            meta: {
                sourceItemId: "alpha",
                targetItemId: "charlie",
                position: "before"
            }
        })).toBe(true);
        expect(list.getItemDescriptors().map((item) => item.id)).toEqual([
            "bravo",
            "alpha",
            "charlie"
        ]);

        expect(handlers[LIST_SELECT_ITEM]({
            meta: {
                itemId: "missing"
            }
        })).toBe(false);
        expect(handlers[LIST_MOVE_ITEM]({
            meta: {
                sourceItemId: "missing",
                targetItemId: "charlie"
            }
        })).toBe(false);
        expect(handlers[LIST_UPDATE_ITEM]({
            meta: {
                itemId: "missing",
                patch: {
                    label: "Missing"
                }
            }
        })).toBe(false);
    });

    it("rejects non-canonical intent payload locations", () => {
        let list = new List({
            items: ["alpha", "bravo"]
        });
        let adapter = new ListTransportAdapter(list);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[LIST_SELECT_ITEM]({
            payload: {
                itemId: "bravo"
            }
        })).toBe(false);
        expect(handlers[LIST_SELECT_ITEM]({
            itemId: "bravo"
        })).toBe(false);
        expect(handlers[LIST_MOVE_ITEM]({
            payload: {
                sourceItemId: "alpha",
                targetItemId: "bravo"
            }
        })).toBe(false);
        expect(handlers[LIST_MOVE_ITEM]({
            sourceItemId: "alpha",
            targetItemId: "bravo"
        })).toBe(false);
        expect(handlers[LIST_UPDATE_ITEM]({
            payload: {
                itemId: "alpha",
                patch: {
                    label: "Alpha"
                }
            }
        })).toBe(false);
        expect(handlers[LIST_UPDATE_ITEM]({
            itemId: "alpha",
            patch: {
                label: "Alpha"
            }
        })).toBe(false);
        expect(list.getSelectedItemId()).toBe(null);
        expect(list.getItemDescriptors().map((item) => item.id)).toEqual(["alpha", "bravo"]);
    });
});
