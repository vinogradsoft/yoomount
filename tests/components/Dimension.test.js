import {expect, it} from "vitest";
import Rectangle from "../../src/components/utils/Rectangle.js";

it("reads each rectangle's dimensions and keeps the returned sizes independent", () => {
    const rect = new Rectangle(12, 7, 320, 180);
    const first = rect.getDimension();
    const second = rect.getDimension();
    expect([first.getWidth(), first.getHeight()]).toEqual([320, 180]);
    first.setWidth(0);
    first.setHeight(12.5);
    expect([first.getWidth(), first.getHeight()]).toEqual([0, 12.5]);
    expect([second.getWidth(), second.getHeight()]).toEqual([320, 180]);
    expect([rect.getWidth(), rect.getHeight()]).toEqual([320, 180]);
});
