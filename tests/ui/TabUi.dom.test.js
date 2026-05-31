// @vitest-environment jsdom

import {afterEach, beforeAll, describe, expect, it, vi} from "vitest";

let Tab;
let TabContainer;

beforeAll(async () => {
    vi.resetModules();
    vi.unmock("../../src/components/ui/TabUI.js");
    vi.unmock("../../src/components/ui/TabContainerUI.js");
    ({default: Tab} = await import("../../src/components/Tab.js"));
    ({default: TabContainer} = await import("../../src/components/TabContainer.js"));
});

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

function findTabElement(root, contextId) {
    return Array.from(root.querySelectorAll("[data-ym-role=\"tab-root\"]"))
        .find((element) => element.getAttribute("data-ym-context-id") === contextId) || null;
}

describe("Tab UI", () => {

    it("renders label, icon and state flags into the actual tab template", () => {
        let tab = new Tab();
        tab.setActionCommand("close-tab");
        tab.setLabel("Alpha");
        tab.setIcon("<svg data-icon=\"alpha\"></svg>");
        tab.setTooltipText("Tooltip A");
        tab.setClosable(false);
        tab.setDirty(true);

        appendRoot(tab);
        tab.transform(tab);

        let root = tab.getHtml().get();
        expect(root.getAttribute("data-ym-state-selected")).toBe(null);
        expect(root.getAttribute("data-ym-state-dirty")).toBe("true");
        expect(root.getAttribute("data-ym-state-closable")).toBe(null);
        expect(root.querySelector("[data-ym-role=\"tab-title\"]").innerHTML).toBe("Alpha");
        expect(root.querySelector("[data-ym-role=\"tab-icon\"]").innerHTML).toContain("data-icon=\"alpha\"");
        let closeTrigger = root.querySelector("[data-ym-role=\"tab-close-trigger\"]");
        expect(closeTrigger.style.display).toBe("flex");
        expect(closeTrigger.style.visibility).toBe("hidden");
        expect(closeTrigger.style.pointerEvents).toBe("none");
        expect(closeTrigger.getAttribute("aria-hidden")).toBe("true");
        expect(closeTrigger.getAttribute("tabindex")).toBe("-1");
    });

    it("emits action events from the close trigger only when the tab is closable and enabled", () => {
        let tab = new Tab();
        let listener = {
            actionPerformed: vi.fn()
        };
        tab.addActionListener(listener);
        tab.setActionCommand("close-tab");

        appendRoot(tab);
        tab.insertToDocument();
        let root = tab.getHtml().get();

        root
            .querySelector("[data-ym-role=\"tab-close-trigger\"]")
            .dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(listener.actionPerformed).toHaveBeenCalledTimes(1);
        expect(listener.actionPerformed.mock.calls[0][0].getActionCommand()).toBe("close-tab");

        tab.setClosable(false);
        tab.setEnable(false);
        tab.transform(tab);
        root
            .querySelector("[data-ym-role=\"tab-close-trigger\"]")
            .dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(listener.actionPerformed).toHaveBeenCalledTimes(1);
    });

});

describe("TabContainer UI", () => {

    it("projects tab ordering into the tabs list element with real child html nodes", () => {
        let tabContainer = new TabContainer();
        appendRoot(tabContainer);

        let first = tabContainer.addTab(null, {title: "One", select: false});
        let second = tabContainer.addTab(null, {title: "Two", select: false});
        let third = tabContainer.insertTab(1, null, {title: "Middle", select: false});

        tabContainer.transform(tabContainer);
        let root = tabContainer.getHtml().get();

        let labels = Array.from(
            root.querySelectorAll("[data-ym-role=\"tab-title\"]")
        ).map((node) => node.textContent);

        expect(first.tabId).toBeTruthy();
        expect(second.tabId).toBeTruthy();
        expect(third.tabId).toBeTruthy();
        expect(labels).toEqual(["One", "Middle", "Two"]);
        expect(findTabElement(root, first.tabId).getAttribute("data-ym-state-selected")).toBe("true");
        expect(findTabElement(root, second.tabId).getAttribute("data-ym-state-selected")).toBe(null);
        expect(findTabElement(root, third.tabId).getAttribute("data-ym-state-selected")).toBe(null);
    });

    it("delegates tab click selection through the request API", () => {
        let tabContainer = new TabContainer();
        let requested = [];

        appendRoot(tabContainer);

        let first = tabContainer.addTab({id: "ctx-a", title: "One"});
        let second = tabContainer.addTab({id: "ctx-b", title: "Two", select: false});
        tabContainer.setSelectionRequestHandler((tabId) => {
            requested.push(tabId);
            return true;
        });
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        tabContainer.getHtml()
            .get()
            .querySelector("[data-ym-context-id=\"" + second.tabId + "\"]")
            .dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(requested).toEqual(["ctx-b"]);
        expect(tabContainer.getSelectedTabId()).toBe(first.tabId);
    });

    it("renders close triggers from the container close policy", () => {
        let tabContainer = new TabContainer();
        let closeRequests = [];

        appendRoot(tabContainer);

        let tab = tabContainer.addTab({id: "ctx-a", title: "One"});
        tabContainer.setCloseRequestHandler((tabId) => {
            closeRequests.push(tabId);
            return true;
        });
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = tabContainer.getHtml().get();
        let closeTrigger = findTabElement(root, tab.tabId)
            .querySelector("[data-ym-role=\"tab-close-trigger\"]");

        expect(closeTrigger.style.display).toBe("flex");
        expect(closeTrigger.style.visibility).toBe("visible");

        tabContainer.setCloseMode("locked");
        expect(closeTrigger.style.display).toBe("flex");
        expect(closeTrigger.style.visibility).toBe("hidden");
        expect(closeTrigger.style.pointerEvents).toBe("none");

        closeTrigger.dispatchEvent(new MouseEvent("click", {bubbles: true}));
        expect(closeRequests).toEqual([]);

        tabContainer.setCloseMode("closable");
        expect(closeTrigger.style.display).toBe("flex");
        expect(closeTrigger.style.visibility).toBe("visible");
        expect(closeTrigger.style.pointerEvents).toBe("");

        closeTrigger.dispatchEvent(new MouseEvent("click", {bubbles: true}));
        expect(closeRequests).toEqual(["ctx-a"]);
    });

    it("keeps DOM ids unique when different tab containers use the same context id", () => {
        let firstContainer = new TabContainer();
        let secondContainer = new TabContainer();

        appendRoot(firstContainer);
        appendRoot(secondContainer);

        firstContainer.addTab({id: "notes", title: "Notes"});
        secondContainer.addTab({id: "notes", title: "Notes"});
        firstContainer.transform(firstContainer);
        secondContainer.transform(secondContainer);

        let firstRoot = firstContainer.getHtml().get();
        let secondRoot = secondContainer.getHtml().get();
        let firstTab = findTabElement(firstRoot, "notes");
        let secondTab = findTabElement(secondRoot, "notes");

        expect(firstTab).toBeInstanceOf(Element);
        expect(secondTab).toBeInstanceOf(Element);
        expect(firstTab.id).not.toBe("notes");
        expect(secondTab.id).not.toBe("notes");
        expect(firstTab.id).not.toBe(secondTab.id);
        expect(firstTab.getAttribute("data-ym-context-id")).toBe("notes");
        expect(secondTab.getAttribute("data-ym-context-id")).toBe("notes");
    });

});
