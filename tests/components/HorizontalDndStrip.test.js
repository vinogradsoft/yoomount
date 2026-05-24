// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import ComponentFactory from "../../src/bootstrap/ComponentFactory.js";
import Frame from "../../src/components/Frame.js";
import HorizontalDndItem from "../../src/components/HorizontalDndItem.js";
import HorizontalDndStrip from "../../src/components/HorizontalDndStrip.js";
import HorizontalDndStripDropZone from "../../src/dnd2/HorizontalDndStripDropZone.js";

function createStripWithItems() {
    return new HorizontalDndStrip({
        items: [
            {id: "item-alpha", label: "Alpha"},
            {id: "item-bravo", label: "Bravo"},
            {id: "item-charlie", label: "Charlie"}
        ]
    });
}

function getItemDomOrder(strip) {
    let target = strip.getRoleTarget("items");
    return Array.from(target.children)
        .filter((element) => element.getAttribute("data-ym-role") === "horizontal-dnd-item-root")
        .map((element) => element.id);
}

describe("HorizontalDndStrip", () => {

    it("builds horizontal items from state", () => {
        let strip = createStripWithItems();

        expect(strip.getName()).toBe("HorizontalDndStrip");
        expect(strip.getItems()).toHaveLength(3);
        expect(strip.getItems().map((item) => item.getLabel())).toEqual([
            "Alpha",
            "Bravo",
            "Charlie"
        ]);
        expect(getItemDomOrder(strip)).toEqual([
            "item-alpha",
            "item-bravo",
            "item-charlie"
        ]);
    });

    it("reorders items through the component public API and mirrors the DOM order", () => {
        let strip = createStripWithItems();

        expect(strip.moveItemToIndex("item-alpha", 2)).toBe(true);

        expect(strip.getItems().map((item) => item.getId())).toEqual([
            "item-bravo",
            "item-charlie",
            "item-alpha"
        ]);
        expect(getItemDomOrder(strip)).toEqual([
            "item-bravo",
            "item-charlie",
            "item-alpha"
        ]);
    });

    it("registers a horizontal dropzone context and draggable item roots", () => {
        let frame = new Frame();
        let strip = createStripWithItems();
        frame.addTo("bottom", strip);

        let engine = strip.getUI().getDragEngine();
        let dropzone = strip.getRoleTarget("items");
        let context = engine.contexts.get(dropzone);

        expect(context).toBeTruthy();
        expect(context.role).toBe("items");
        expect(context.dropzoneSettings.getDirection()).toBe("horizontal");
        expect(strip.getItems()[0].draggableFormat).toBe("horizontal-dnd-item-root");

        engine.unregisterFrame(frame);
        engine.unregister(strip);
        strip.getItems().forEach((item) => engine.unregister(item));
    });

    it("uses same-strip reorder semantics in the dropzone program", () => {
        let strip = createStripWithItems();
        let program = new HorizontalDndStripDropZone();
        let dragged = strip.getItems()[0];

        expect(program.getAcceptable()).toEqual(["HorizontalDndItem"]);
        expect(program.dropCondition(
            dragged,
            strip,
            0,
            "items",
            strip,
            2,
            "items"
        )).toBe(true);
        expect(program.drop(
            dragged,
            strip,
            0,
            "items",
            strip,
            2,
            "items"
        )).toBe(true);
        expect(strip.getItems().map((item) => item.getId())).toEqual([
            "item-bravo",
            "item-charlie",
            "item-alpha"
        ]);
    });

    it("moves items between strips through the dropzone program", () => {
        let source = createStripWithItems();
        let target = new HorizontalDndStrip({
            items: [
                {id: "target-one", label: "One"},
                {id: "target-two", label: "Two"}
            ]
        });
        let program = new HorizontalDndStripDropZone();
        let dragged = source.getItems()[2];

        expect(program.dropCondition(
            dragged,
            source,
            2,
            "items",
            target,
            1,
            "items"
        )).toBe(true);
        expect(program.drop(
            dragged,
            source,
            2,
            "items",
            target,
            1,
            "items"
        )).toBe(true);

        expect(source.getItems().map((item) => item.getId())).toEqual([
            "item-alpha",
            "item-bravo"
        ]);
        expect(target.getItems().map((item) => item.getId())).toEqual([
            "target-one",
            "item-charlie",
            "target-two"
        ]);
        expect(dragged.getParent()).toBe(target);
    });

    it("allows transfer into an empty strip at index zero", () => {
        let source = createStripWithItems();
        let target = new HorizontalDndStrip();
        let program = new HorizontalDndStripDropZone();
        let dragged = source.getItems()[1];

        expect(program.dropCondition(
            dragged,
            source,
            1,
            "items",
            target,
            0,
            "items"
        )).toBe(true);
        expect(program.drop(
            dragged,
            source,
            1,
            "items",
            target,
            0,
            "items"
        )).toBe(true);

        expect(source.getItems().map((item) => item.getId())).toEqual([
            "item-alpha",
            "item-charlie"
        ]);
        expect(target.getItems().map((item) => item.getId())).toEqual([
            "item-bravo"
        ]);
    });

    it("keeps item state in the strip config instead of serializing stand items as children", () => {
        let strip = createStripWithItems();
        strip.setRole("bottom");

        expect(strip.toConfig()).toEqual({
            component: "HorizontalDndStrip",
            role: "bottom",
            state: {
                items: [
                    {id: "item-alpha", label: "Alpha"},
                    {id: "item-bravo", label: "Bravo"},
                    {id: "item-charlie", label: "Charlie"}
                ]
            }
        });
    });

    it("is available from the default component factory", () => {
        let factory = new ComponentFactory();

        expect(factory.create("HorizontalDndStrip")).toBeInstanceOf(HorizontalDndStrip);
        expect(factory.create("HorizontalDndItem")).toBeInstanceOf(HorizontalDndItem);
    });

});
