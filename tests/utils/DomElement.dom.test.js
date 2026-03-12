// @vitest-environment jsdom

import {afterEach, describe, expect, it, vi} from "vitest";
import DomElement from "../../src/utils/DomElement.js";

afterEach(() => {
    document.body.innerHTML = "";
});

describe("DomElement", () => {

    it("creates, mutates and queries DOM content through the jQuery-like wrapper", () => {
        let root = DomElement.fromHTML("<div id=\"root\"><span class=\"title\">Alpha</span></div>");
        root.attr("data-probe", "on").addClass("panel active");
        root.append("<button class=\"action\">Go</button>");
        root.prepend("<i class=\"icon\"></i>");

        document.body.appendChild(root.get());

        expect(root.getId()).toBe("root");
        expect(root.attr("data-probe")).toBe("on");
        expect(root.hasClass("panel")).toBe(true);
        expect(root.find(".title").text()).toBe("Alpha");
        expect(root.findAll(".action")).toHaveLength(1);
        expect(root.children()).toHaveLength(3);

        root.find(".title").html("<b>Beta</b>");
        expect(root.find(".title").html()).toBe("<b>Beta</b>");

        let clone = root.clone();
        expect(clone.get()).not.toBe(root.get());
        expect(clone.find(".title").html()).toBe("<b>Beta</b>");
    });

    it("supports delegated events with event data and handler removal", () => {
        let root = DomElement.fromHTML("<div id=\"root\"><button class=\"action\">Run</button></div>");
        let handler = vi.fn((event) => {
            expect(event.data).toEqual({mode: "delegated"});
        });

        document.body.appendChild(root.get());
        root.on("click", ".action", {mode: "delegated"}, handler);

        root.find(".action").get().dispatchEvent(new MouseEvent("click", {bubbles: true}));
        expect(handler).toHaveBeenCalledTimes(1);

        root.off("click", ".action", handler);
        root.find(".action").get().dispatchEvent(new MouseEvent("click", {bubbles: true}));
        expect(handler).toHaveBeenCalledTimes(1);
    });

});
