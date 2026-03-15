import {describe, expect, it} from "vitest";
import $ from "../../src/utils/DOMUtils.js";

describe("DOMUtils", () => {

    it("returns a boolean from isEmptyObject for both object and nullish inputs", () => {
        expect($.isEmptyObject({})).toBe(true);
        expect($.isEmptyObject({value: 1})).toBe(false);
        expect($.isEmptyObject(null)).toBe(false);
        expect($.isEmptyObject(undefined)).toBe(false);
    });

});
