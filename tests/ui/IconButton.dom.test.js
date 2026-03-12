// @vitest-environment jsdom

import {afterEach, describe, expect, it, vi} from "vitest";
import IconButton from "../../src/components/IconButton.js";

afterEach(() => {
    document.body.innerHTML = "";
});

function appendRoot(component) {
    let html = component.getHtml();
    let element = html != null && typeof html.get === "function" ? html.get() : null;
    if (element != null && !document.body.contains(element)) {
        document.body.appendChild(element);
    }
}

describe("IconButton UI", () => {

    it("renders icon markup and state flags into the real button root", () => {
        let button = new IconButton();
        button.setIcon("<svg data-icon=\"run\"></svg>");
        button.setSelected(true);

        appendRoot(button);
        button.transform(button);

        let root = button.getHtml().get();
        expect(root.getAttribute("data-ym-role")).toBe("icon-button-root");
        expect(root.innerHTML).toContain("data-icon=\"run\"");
        expect(root.getAttribute("data-ym-state-selected")).toBe("true");

        button.setEnable(false);
        expect(root.getAttribute("data-ym-state-disabled")).toBe("true");
        expect(root.getAttribute("data-ym-state-selected")).toBe(null);
    });

    it("dispatches actions only when enabled and when a command is configured", () => {
        let button = new IconButton();
        let listener = {
            actionPerformed: vi.fn()
        };
        button.addActionListener(listener);
        button.setActionCommand("run");

        appendRoot(button);
        button.insertToDocument();

        let root = document.getElementById(button.getId());
        root.dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(listener.actionPerformed).toHaveBeenCalledTimes(1);
        expect(listener.actionPerformed.mock.calls[0][0].getActionCommand()).toBe("run");

        button.setEnable(false);
        root.dispatchEvent(new MouseEvent("click", {bubbles: true}));
        expect(listener.actionPerformed).toHaveBeenCalledTimes(1);

        let passiveButton = new IconButton();
        let passiveListener = {
            actionPerformed: vi.fn()
        };
        passiveButton.addActionListener(passiveListener);
        appendRoot(passiveButton);
        passiveButton.insertToDocument();

        document
            .getElementById(passiveButton.getId())
            .dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(passiveListener.actionPerformed).not.toHaveBeenCalled();
    });

});
