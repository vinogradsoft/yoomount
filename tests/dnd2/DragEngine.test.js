import {describe, expect, it} from "vitest";
import DragEngine from "../../src/dnd2/DragEngine.js";
import SpaceOrientation from "../../src/dnd2/geometry/SpaceOrientation.js";

describe("DragEngine", () => {

    it("keeps kaban vertical direction math intact", () => {
        let engine = new DragEngine();
        let segment = {side: SpaceOrientation.BOTTOM};

        expect(engine.verticalDirection(2, segment, 0, 3)).toBe(2);
        expect(engine.verticalDirection(2, {side: SpaceOrientation.TOP}, 4, 4)).toBe(1);
    });

    it("keeps kaban horizontal direction math intact", () => {
        let engine = new DragEngine();

        expect(engine.horizontalDirection(1, {side: SpaceOrientation.RIGHT}, 0, 2)).toBe(1);
        expect(engine.horizontalDirection(1, {side: SpaceOrientation.LEFT}, 3, 3)).toBe(0);
    });

});
