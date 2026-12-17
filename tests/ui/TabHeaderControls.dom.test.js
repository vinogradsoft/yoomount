// @vitest-environment jsdom

import {afterEach, beforeAll, describe, expect, it, vi} from "vitest";

let IconButton;
let TabContainer;

beforeAll(async () => {
    vi.resetModules();
    vi.doUnmock("../../src/components/ui/TabUI.js");
    vi.doUnmock("../../src/components/ui/TabContainerUI.js");
    ({default: IconButton} = await import("../../src/components/IconButton.js"));
    ({default: TabContainer} = await import("../../src/components/TabContainer.js"));
});

function appendRoot(component) {
    let html = component.getHtml();
    let element = html != null && typeof html.get === "function" ? html.get() : null;
    if (element != null && !document.body.contains(element)) {
        document.body.appendChild(element);
    }
}

function getVisibleButtonLabels(root) {
    return Array.from(root.querySelectorAll('[data-ym-role="icon-button-root"]'))
        .filter((node) => node instanceof HTMLElement && node.style.display !== "none")
        .map((node) => node.textContent.trim());
}

describe("TabContainer header controls", () => {

    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("projects active tab header controls into the right tab strip zone and switches them by active tab", () => {
        let tabContainer = new TabContainer();
        let buttonA = new IconButton();
        let buttonB = new IconButton();

        buttonA.setIcon("A");
        buttonA.setActionCommand("preview-a");
        buttonB.setIcon("B");
        buttonB.setActionCommand("preview-b");

        let first = tabContainer.addTab(null, {title: "Alpha"});
        let second = tabContainer.addTab(null, {title: "Beta", select: false});

        appendRoot(tabContainer);
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        tabContainer.setTabHeaderControls(first.tabId, [buttonA]);
        tabContainer.setTabHeaderControls(second.tabId, [buttonB]);

        let root = document.getElementById(tabContainer.getId());
        expect(root).not.toBe(null);
        let actionsRoot = root.querySelector('[data-ym-role="tabs-header-controls"]');

        expect(actionsRoot).not.toBe(null);
        expect(getVisibleButtonLabels(actionsRoot)).toEqual(["A"]);

        tabContainer.selectTabById(second.tabId);
        expect(getVisibleButtonLabels(actionsRoot)).toEqual(["B"]);

        tabContainer.removeTabById(second.tabId);
        expect(getVisibleButtonLabels(actionsRoot)).toEqual(["A"]);
        expect(actionsRoot.querySelectorAll('[data-ym-role="icon-button-root"]')).toHaveLength(1);
        expect(tabContainer.getTabHeaderControls(first.tabId)).toEqual([buttonA]);
    });

});
