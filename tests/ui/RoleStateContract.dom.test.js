// @vitest-environment jsdom

import {afterEach, describe, expect, it} from "vitest";
import $ from "../../src/utils/DOMUtils.js";
import {assertRequiredRoles} from "../../src/components/ui/RoleContract.js";
import {setStateFlag, setUiFlag, setUiValue} from "../../src/components/ui/StateContract.js";

afterEach(() => {
    document.body.innerHTML = "";
});

describe("DOM role and state contracts", () => {

    it("accepts complete role contracts and rejects missing structural roles", () => {
        let complete = $(
            "<div data-ym-role=\"root\"><span data-ym-role=\"title\"></span><button data-ym-role=\"close\"></button></div>"
        );
        let incomplete = $("<div data-ym-role=\"root\"><span data-ym-role=\"title\"></span></div>");

        expect(assertRequiredRoles("Probe", complete, ["root", "title", "close"])).toBe(true);
        expect(() => assertRequiredRoles("Probe", incomplete, ["root", "title", "close"]))
            .toThrow("Probe role contract failed: missing roles close");
    });

    it("writes and removes ui/state attributes on DOM targets", () => {
        let root = document.createElement("div");

        expect(setUiFlag(root, "visible", true)).toBe(true);
        expect(root.getAttribute("data-ym-visible")).toBe("true");

        expect(setUiValue(root, "mode", "source")).toBe(true);
        expect(root.getAttribute("data-ym-mode")).toBe("source");

        expect(setStateFlag(root, "selected", true)).toBe(true);
        expect(root.getAttribute("data-ym-state-selected")).toBe("true");

        expect(setUiFlag(root, "visible", false)).toBe(true);
        expect(setUiValue(root, "mode", "")).toBe(true);
        expect(setStateFlag(root, "selected", false)).toBe(true);
        expect(root.hasAttribute("data-ym-visible")).toBe(false);
        expect(root.hasAttribute("data-ym-mode")).toBe(false);
        expect(root.hasAttribute("data-ym-state-selected")).toBe(false);
    });

});
