import {describe, expect, it} from "vitest";
import TabSelectionModel from "../../src/components/TabSelectionModel.js";

describe("TabSelectionModel", () => {

    it("tracks selected tab id and disabled ids through a tab-specific selection contract", () => {
        let model = new TabSelectionModel();

        expect(model.getSelectedId()).toBe(null);
        expect(model.hasSelection()).toBe(false);

        expect(model.setSelectedId("ctx-b")).toBe(true);
        expect(model.getSelectedId()).toBe("ctx-b");
        expect(model.hasSelection()).toBe(true);

        expect(model.addDisabledIds(["ctx-a", "ctx-b", "ctx-a"])).toBe(true);
        expect(model.getDisabledIds()).toEqual(["ctx-a", "ctx-b"]);
        expect(model.isDisabled("ctx-b")).toBe(true);

        expect(model.removeDisabledIds(["ctx-a"])).toBe(true);
        expect(model.getDisabledIds()).toEqual(["ctx-b"]);

        expect(model.clearSelection()).toBe(true);
        expect(model.getSelectedId()).toBe(null);
        expect(model.hasSelection()).toBe(false);
    });

});
