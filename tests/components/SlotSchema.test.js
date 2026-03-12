import {describe, expect, it} from "vitest";
import SlotSchema from "../../src/components/SlotSchema.js";

describe("SlotSchema", () => {

    it("registers slots with aliases and resolves selectors through the owner contract", () => {
        let schema = new SlotSchema({defaultSlotName: "body"})
            .register("body", ".body")
            .register("head", (owner) => "." + owner.kind + "-head", ["title"]);

        expect(schema.getNames()).toEqual(["body", "head"]);
        expect(schema.normalize(null)).toBe("body");
        expect(schema.normalize("title")).toBe("head");
        expect(schema.resolve("title", {kind: "panel"}, "Panel")).toEqual({
            name: "head",
            selector: ".panel-head"
        });
    });

    it("serializes selectors back to canonical slot names and throws for unsupported slots", () => {
        let schema = new SlotSchema({defaultSlotName: "body"})
            .register("body", ".body")
            .register("head", ".head", ["title"]);

        expect(schema.serialize("title", ".ignored", {})).toBe("head");
        expect(schema.serialize(null, ".head", {})).toBe("body");
        expect(schema.serialize("unknown", ".missing", {})).toBe(null);
        expect(() => schema.assertSupported("unknown", "Panel")).toThrow("Panel does not support slot \"unknown\"");
    });

});
