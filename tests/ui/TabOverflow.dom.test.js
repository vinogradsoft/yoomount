// @vitest-environment jsdom

import {afterEach, beforeAll, describe, expect, it, vi} from "vitest";

let TabContainer;

beforeAll(async () => {
    vi.resetModules();
    vi.doUnmock("../../src/components/ui/TabUI.js");
    vi.doUnmock("../../src/components/ui/TabContainerUI.js");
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

function setElementRect(element, rect) {
    element.getBoundingClientRect = () => ({
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height
    });
}

function defineLayoutMetric(element, name, value) {
    Object.defineProperty(element, name, {
        configurable: true,
        value
    });
}

function defineLayoutMetricGetter(element, name, getter) {
    Object.defineProperty(element, name, {
        configurable: true,
        get: getter
    });
}

function findTabElement(root, contextId) {
    return Array.from(root.querySelectorAll("[data-ym-role=\"tab-root\"]"))
        .find((element) => element.getAttribute("data-ym-context-id") === contextId) || null;
}

describe("Tab overflow UI", () => {

    it("projects hidden tabs into the overflow popup, selects them from the menu, and removes the trigger on teardown", async () => {
        let tabContainer = new TabContainer();
        let first = tabContainer.addTab(null, {title: "One"});
        tabContainer.addTab(null, {title: "Two", select: false});
        let third = tabContainer.addTab(null, {title: "Three", select: false});

        appendRoot(tabContainer);
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = document.getElementById(tabContainer.getId());
        let tabsList = root.querySelector("[data-ym-role=\"tabs-list\"]");

        defineLayoutMetric(tabsList, "clientWidth", 100);
        defineLayoutMetric(tabsList, "scrollWidth", 180);
        tabsList.scrollLeft = 0;

        setElementRect(tabsList, {
            left: 0,
            right: 100,
            top: 0,
            bottom: 24,
            width: 100,
            height: 24
        });
        setElementRect(findTabElement(root, first.tabId), {
            left: 0,
            right: 40,
            top: 0,
            bottom: 24,
            width: 40,
            height: 24
        });
        setElementRect(findTabElement(root, third.tabId), {
            left: 110,
            right: 170,
            top: 0,
            bottom: 24,
            width: 60,
            height: 24
        });
        setElementRect(findTabElement(root, tabContainer.getTabContextId(tabContainer.getTab(1))), {
            left: 40,
            right: 100,
            top: 0,
            bottom: 24,
            width: 60,
            height: 24
        });

        let hiddenTabElement = findTabElement(root, third.tabId);
        hiddenTabElement.scrollIntoView = vi.fn();
        let requestSelectTabById = vi.spyOn(tabContainer, "requestSelectTabById");

        tabContainer.transform(tabContainer);

        let overflowTrigger = root.querySelector("[data-ym-role=\"tabs-overflow-trigger\"]");
        expect(overflowTrigger).not.toBe(null);
        expect(overflowTrigger.style.display).not.toBe("none");
        expect(root.getAttribute("data-ym-scroll-right")).toBe("true");
        expect(root.hasAttribute("data-ym-scroll-left")).toBe(false);

        setElementRect(overflowTrigger, {
            left: 120,
            right: 144,
            top: 0,
            bottom: 24,
            width: 24,
            height: 24
        });

        tabsList.scrollLeft = 40;
        tabContainer.transform(tabContainer);

        expect(root.getAttribute("data-ym-scroll-left")).toBe("true");
        expect(root.getAttribute("data-ym-scroll-right")).toBe("true");

        tabsList.scrollLeft = 80;
        tabContainer.transform(tabContainer);

        expect(root.getAttribute("data-ym-scroll-left")).toBe("true");
        expect(root.hasAttribute("data-ym-scroll-right")).toBe(false);

        overflowTrigger.dispatchEvent(new MouseEvent("click", {bubbles: true}));

        let popupRoot = document.querySelector("[data-ym-role=\"popup-menu-root\"]");
        expect(popupRoot).not.toBe(null);
        expect(popupRoot.getAttribute("data-ym-state-open")).toBe("true");
        expect(Array.from(
            popupRoot.querySelectorAll("[data-ym-role=\"menu-item-title\"]")
        ).map((node) => node.textContent)).toEqual(["Three"]);

        popupRoot
            .querySelector("[data-ym-role=\"menu-item-root\"]")
            .dispatchEvent(new MouseEvent("click", {bubbles: true}));

        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(requestSelectTabById).toHaveBeenCalledWith(third.tabId);
        expect(tabContainer.getSelectedTabId()).toBe(third.tabId);
        expect(hiddenTabElement.scrollIntoView).toHaveBeenCalled();
        expect(document.getElementById(popupRoot.id)).toBe(null);

        tabContainer.removeFromDocument();
        expect(root.querySelector("[data-ym-role=\"tabs-overflow-trigger\"]")).toBe(null);
    });

    it("removes stale overflow triggers when the controller is reinstalled", () => {
        let tabContainer = new TabContainer();
        tabContainer.addTab(null, {title: "One"});
        tabContainer.addTab(null, {title: "Two", select: false});

        appendRoot(tabContainer);
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = document.getElementById(tabContainer.getId());
        let host = root.querySelector("[data-ym-role=\"tabs-overflow-space\"]");
        let trigger = host.querySelector("[data-ym-role=\"tabs-overflow-trigger\"]");
        let staleTrigger = trigger.cloneNode(true);
        staleTrigger.removeAttribute("id");
        host.appendChild(staleTrigger);

        expect(host.querySelectorAll("[data-ym-role=\"tabs-overflow-trigger\"]").length).toBe(2);

        tabContainer.getUI().installOverflowController(tabContainer);

        expect(host.querySelectorAll("[data-ym-role=\"tabs-overflow-trigger\"]").length).toBe(1);
    });

    it("closes hidden closable tabs from the overflow popup close trigger", async () => {
        let tabContainer = new TabContainer();
        let first = tabContainer.addTab(null, {title: "One"});
        tabContainer.addTab(null, {title: "Two", select: false});
        let third = tabContainer.addTab(null, {title: "Three", select: false});

        appendRoot(tabContainer);
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = document.getElementById(tabContainer.getId());
        let tabsList = root.querySelector("[data-ym-role=\"tabs-list\"]");

        defineLayoutMetric(tabsList, "clientWidth", 100);
        defineLayoutMetric(tabsList, "scrollWidth", 180);
        tabsList.scrollLeft = 0;

        setElementRect(tabsList, {
            left: 0,
            right: 100,
            top: 0,
            bottom: 24,
            width: 100,
            height: 24
        });
        setElementRect(findTabElement(root, first.tabId), {
            left: 0,
            right: 40,
            top: 0,
            bottom: 24,
            width: 40,
            height: 24
        });
        setElementRect(findTabElement(root, third.tabId), {
            left: 110,
            right: 170,
            top: 0,
            bottom: 24,
            width: 60,
            height: 24
        });
        setElementRect(findTabElement(root, tabContainer.getTabContextId(tabContainer.getTab(1))), {
            left: 40,
            right: 100,
            top: 0,
            bottom: 24,
            width: 60,
            height: 24
        });

        let requestCloseTabById = vi.spyOn(tabContainer, "requestCloseTabById");
        let requestSelectTabById = vi.spyOn(tabContainer, "requestSelectTabById");

        tabContainer.transform(tabContainer);

        let overflowTrigger = root.querySelector("[data-ym-role=\"tabs-overflow-trigger\"]");
        expect(overflowTrigger).not.toBe(null);
        setElementRect(overflowTrigger, {
            left: 120,
            right: 144,
            top: 0,
            bottom: 24,
            width: 24,
            height: 24
        });

        overflowTrigger.dispatchEvent(new MouseEvent("click", {bubbles: true}));

        let popupRoot = document.querySelector("[data-ym-role=\"popup-menu-root\"]");
        expect(popupRoot).not.toBe(null);

        let closeTrigger = popupRoot.querySelector("[data-ym-role=\"tabs-overflow-close-trigger\"]");
        expect(closeTrigger).not.toBe(null);
        expect(closeTrigger.getAttribute("data-ym-tab-id")).toBe(third.tabId);

        closeTrigger.dispatchEvent(new MouseEvent("click", {bubbles: true}));
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(requestCloseTabById).toHaveBeenCalledWith(third.tabId);
        expect(requestSelectTabById).not.toHaveBeenCalled();
        expect(tabContainer.getTabById(third.tabId)).toBe(null);
        expect(document.getElementById(popupRoot.id)).toBe(null);
    });

    it("uses vertical wheel input to scroll the tab strip when overflow is active", () => {
        let tabContainer = new TabContainer();
        tabContainer.addTab(null, {title: "One"});
        tabContainer.addTab(null, {title: "Two", select: false});

        appendRoot(tabContainer);
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = document.getElementById(tabContainer.getId());
        let tabsList = root.querySelector("[data-ym-role=\"tabs-list\"]");

        defineLayoutMetric(tabsList, "clientWidth", 90);
        defineLayoutMetric(tabsList, "scrollWidth", 170);
        tabsList.scrollLeft = 12;

        setElementRect(tabsList, {
            left: 0,
            right: 90,
            top: 0,
            bottom: 24,
            width: 90,
            height: 24
        });
        Array.from(root.querySelectorAll("[data-ym-role=\"tab-root\"]")).forEach((element, index) => {
            setElementRect(element, {
                left: index * 80,
                right: (index * 80) + 80,
                top: 0,
                bottom: 24,
                width: 80,
                height: 24
            });
        });

        tabContainer.transform(tabContainer);

        let wheelEvent = new WheelEvent("wheel", {
            bubbles: true,
            cancelable: true,
            deltaY: 30,
            deltaX: 0
        });

        tabsList.dispatchEvent(wheelEvent);

        expect(wheelEvent.defaultPrevented).toBe(true);
        expect(tabsList.scrollLeft).toBe(42);
        expect(root.getAttribute("data-ym-scroll-left")).toBe("true");
        expect(root.getAttribute("data-ym-scroll-right")).toBe("true");
    });

    it("keeps the selected tab visible when the available tab strip width shrinks", () => {
        let tabContainer = new TabContainer();
        tabContainer.addTab(null, {title: "One", select: false});
        tabContainer.addTab(null, {title: "Two", select: false});
        let selected = tabContainer.addTab(null, {title: "Three"});

        appendRoot(tabContainer);
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = document.getElementById(tabContainer.getId());
        let tabsList = root.querySelector("[data-ym-role=\"tabs-list\"]");
        let clientWidth = 160;

        defineLayoutMetricGetter(tabsList, "clientWidth", () => clientWidth);
        defineLayoutMetric(tabsList, "scrollWidth", 240);
        tabsList.scrollLeft = 80;

        tabsList.getBoundingClientRect = () => ({
            left: 0,
            right: clientWidth,
            top: 0,
            bottom: 24,
            width: clientWidth,
            height: 24
        });

        Array.from(root.querySelectorAll("[data-ym-role=\"tab-root\"]")).forEach((element, index) => {
            element.getBoundingClientRect = () => {
                let left = (index * 80) - tabsList.scrollLeft;
                return {
                    left: left,
                    right: left + 80,
                    top: 0,
                    bottom: 24,
                    width: 80,
                    height: 24
                };
            };
        });

        tabContainer.transform(tabContainer);
        expect(tabContainer.getSelectedTabId()).toBe(selected.tabId);
        expect(tabsList.scrollLeft).toBe(80);

        clientWidth = 100;
        tabContainer.transform(tabContainer);

        expect(tabsList.scrollLeft).toBe(140);
        expect(root.getAttribute("data-ym-scroll-left")).toBe("true");
        expect(root.hasAttribute("data-ym-scroll-right")).toBe(false);
    });

    it("allows manual scroll to hide the selected tab until the strip size changes", () => {
        let tabContainer = new TabContainer();
        let selected = tabContainer.addTab(null, {title: "One"});
        tabContainer.addTab(null, {title: "Two", select: false});
        tabContainer.addTab(null, {title: "Three", select: false});

        appendRoot(tabContainer);
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = document.getElementById(tabContainer.getId());
        let tabsList = root.querySelector("[data-ym-role=\"tabs-list\"]");
        let clientWidth = 160;

        defineLayoutMetricGetter(tabsList, "clientWidth", () => clientWidth);
        defineLayoutMetric(tabsList, "scrollWidth", 240);
        tabsList.scrollLeft = 0;

        tabsList.getBoundingClientRect = () => ({
            left: 0,
            right: clientWidth,
            top: 0,
            bottom: 24,
            width: clientWidth,
            height: 24
        });

        Array.from(root.querySelectorAll("[data-ym-role=\"tab-root\"]")).forEach((element, index) => {
            element.getBoundingClientRect = () => {
                let left = (index * 80) - tabsList.scrollLeft;
                return {
                    left: left,
                    right: left + 80,
                    top: 0,
                    bottom: 24,
                    width: 80,
                    height: 24
                };
            };
        });

        tabContainer.transform(tabContainer);
        expect(tabContainer.getSelectedTabId()).toBe(selected.tabId);
        expect(tabsList.scrollLeft).toBe(0);

        tabsList.scrollLeft = 80;
        tabContainer.transform(tabContainer);

        expect(tabsList.scrollLeft).toBe(80);
        expect(root.getAttribute("data-ym-scroll-left")).toBe("true");
        expect(root.hasAttribute("data-ym-scroll-right")).toBe(false);

        clientWidth = 100;
        tabContainer.transform(tabContainer);

        expect(tabsList.scrollLeft).toBe(0);
        expect(root.hasAttribute("data-ym-scroll-left")).toBe(false);
        expect(root.getAttribute("data-ym-scroll-right")).toBe("true");
    });

    it("preserves the tab strip scroll for one refresh when an interaction requests it", () => {
        let tabContainer = new TabContainer();
        let first = tabContainer.addTab(null, {title: "One", select: false});
        let second = tabContainer.addTab(null, {title: "Two"});
        tabContainer.addTab(null, {title: "Three", select: false});
        let fourth = tabContainer.addTab(null, {title: "Four", select: false});

        appendRoot(tabContainer);
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = document.getElementById(tabContainer.getId());
        let tabsList = root.querySelector("[data-ym-role=\"tabs-list\"]");

        defineLayoutMetric(tabsList, "clientWidth", 160);
        defineLayoutMetric(tabsList, "scrollWidth", 320);
        tabsList.scrollLeft = 80;

        tabsList.getBoundingClientRect = () => ({
            left: 0,
            right: 160,
            top: 0,
            bottom: 24,
            width: 160,
            height: 24
        });

        Array.from(root.querySelectorAll("[data-ym-role=\"tab-root\"]")).forEach((element) => {
            element.getBoundingClientRect = () => {
                let contextId = element.getAttribute("data-ym-context-id");
                let index = tabContainer.getTabIndexById(contextId);
                let left = (index * 80) - tabsList.scrollLeft;
                return {
                    left: left,
                    right: left + 80,
                    top: 0,
                    bottom: 24,
                    width: 80,
                    height: 24
                };
            };
        });

        tabContainer.transform(tabContainer);
        expect(tabContainer.getSelectedTabId()).toBe(second.tabId);
        expect(tabsList.scrollLeft).toBe(80);

        expect(tabContainer.getUI().preserveOverflowScrollOnNextRefresh(tabContainer)).toBe(true);
        expect(tabContainer.selectTabById(fourth.tabId)).toBe(true);

        expect(tabContainer.getSelectedTabId()).toBe(fourth.tabId);
        expect(tabsList.scrollLeft).toBe(80);

        expect(tabContainer.selectTabById(first.tabId)).toBe(true);
        expect(tabContainer.getSelectedTabId()).toBe(first.tabId);
        expect(tabsList.scrollLeft).toBe(0);
    });

    it("preserves the visible tab anchor when tab order changes before the viewport", () => {
        let tabContainer = new TabContainer();
        let first = tabContainer.addTab(null, {title: "One", select: false});
        let second = tabContainer.addTab(null, {title: "Two"});
        tabContainer.addTab(null, {title: "Three", select: false});
        let fourth = tabContainer.addTab(null, {title: "Four", select: false});

        appendRoot(tabContainer);
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = document.getElementById(tabContainer.getId());
        let tabsList = root.querySelector("[data-ym-role=\"tabs-list\"]");

        defineLayoutMetric(tabsList, "clientWidth", 160);
        defineLayoutMetric(tabsList, "scrollWidth", 320);
        tabsList.scrollLeft = 80;

        tabsList.getBoundingClientRect = () => ({
            left: 0,
            right: 160,
            top: 0,
            bottom: 24,
            width: 160,
            height: 24
        });

        Array.from(root.querySelectorAll("[data-ym-role=\"tab-root\"]")).forEach((element) => {
            element.getBoundingClientRect = () => {
                let contextId = element.getAttribute("data-ym-context-id");
                let index = tabContainer.getTabIndexById(contextId);
                let left = (index * 80) - tabsList.scrollLeft;
                return {
                    left: left,
                    right: left + 80,
                    top: 0,
                    bottom: 24,
                    width: 80,
                    height: 24
                };
            };
        });

        tabContainer.transform(tabContainer);
        expect(tabContainer.getSelectedTabId()).toBe(second.tabId);
        expect(tabsList.scrollLeft).toBe(80);

        expect(tabContainer.getUI().preserveOverflowScrollOnNextRefresh(tabContainer)).toBe(true);
        expect(tabContainer.moveTabToIndex(fourth.tabId, 1)).toBe(true);

        expect(tabContainer.getTabDescriptors().map((descriptor) => descriptor.label)).toEqual([
            "One",
            "Four",
            "Two",
            "Three"
        ]);
        expect(tabContainer.getSelectedTabId()).toBe(second.tabId);
        expect(tabsList.scrollLeft).toBe(160);

        expect(tabContainer.selectTabById(first.tabId)).toBe(true);
        expect(tabsList.scrollLeft).toBe(0);
    });

    it("preserves the dropped tab at an explicit preview offset when tab order changes", () => {
        let tabContainer = new TabContainer();
        tabContainer.addTab(null, {title: "One", select: false});
        let second = tabContainer.addTab(null, {title: "Two"});
        tabContainer.addTab(null, {title: "Three", select: false});
        let fourth = tabContainer.addTab(null, {title: "Four", select: false});

        appendRoot(tabContainer);
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = document.getElementById(tabContainer.getId());
        let tabsList = root.querySelector("[data-ym-role=\"tabs-list\"]");

        defineLayoutMetric(tabsList, "clientWidth", 160);
        defineLayoutMetric(tabsList, "scrollWidth", 320);
        tabsList.scrollLeft = 80;

        tabsList.getBoundingClientRect = () => ({
            left: 0,
            right: 160,
            top: 0,
            bottom: 24,
            width: 160,
            height: 24
        });

        Array.from(root.querySelectorAll("[data-ym-role=\"tab-root\"]")).forEach((element) => {
            element.getBoundingClientRect = () => {
                let contextId = element.getAttribute("data-ym-context-id");
                let index = tabContainer.getTabIndexById(contextId);
                let left = (index * 80) - tabsList.scrollLeft;
                return {
                    left: left,
                    right: left + 80,
                    top: 0,
                    bottom: 24,
                    width: 80,
                    height: 24
                };
            };
        });

        tabContainer.transform(tabContainer);
        expect(tabContainer.getSelectedTabId()).toBe(second.tabId);
        expect(tabsList.scrollLeft).toBe(80);

        expect(tabContainer.getUI().preserveOverflowTabPositionOnNextRefresh(
            tabContainer,
            fourth.tabId,
            80
        )).toBe(true);
        expect(tabContainer.moveTabToIndex(fourth.tabId, 1)).toBe(true);

        expect(tabContainer.getTabDescriptors().map((descriptor) => descriptor.label)).toEqual([
            "One",
            "Four",
            "Two",
            "Three"
        ]);
        expect(tabContainer.getSelectedTabId()).toBe(second.tabId);
        expect(tabsList.scrollLeft).toBe(0);

        let fourthRect = findTabElement(root, fourth.tabId).getBoundingClientRect();
        let listRect = tabsList.getBoundingClientRect();
        expect(fourthRect.left - listRect.left).toBe(80);
    });

    it("defers explicit tab position preservation until the tab reaches the expected index", () => {
        let tabContainer = new TabContainer();
        tabContainer.addTab(null, {title: "One", select: false});
        let second = tabContainer.addTab(null, {title: "Two"});
        tabContainer.addTab(null, {title: "Three", select: false});
        let fourth = tabContainer.addTab(null, {title: "Four", select: false});

        appendRoot(tabContainer);
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = document.getElementById(tabContainer.getId());
        let tabsList = root.querySelector("[data-ym-role=\"tabs-list\"]");

        defineLayoutMetric(tabsList, "clientWidth", 160);
        defineLayoutMetric(tabsList, "scrollWidth", 320);
        tabsList.scrollLeft = 80;

        tabsList.getBoundingClientRect = () => ({
            left: 0,
            right: 160,
            top: 0,
            bottom: 24,
            width: 160,
            height: 24
        });

        Array.from(root.querySelectorAll("[data-ym-role=\"tab-root\"]")).forEach((element) => {
            element.getBoundingClientRect = () => {
                let contextId = element.getAttribute("data-ym-context-id");
                let index = tabContainer.getTabIndexById(contextId);
                let left = (index * 80) - tabsList.scrollLeft;
                return {
                    left: left,
                    right: left + 80,
                    top: 0,
                    bottom: 24,
                    width: 80,
                    height: 24
                };
            };
        });

        tabContainer.transform(tabContainer);
        expect(tabContainer.getSelectedTabId()).toBe(second.tabId);
        expect(tabsList.scrollLeft).toBe(80);

        expect(tabContainer.getUI().preserveOverflowTabPositionOnNextRefresh(
            tabContainer,
            fourth.tabId,
            80,
            1
        )).toBe(true);
        expect(tabContainer.selectTabById(fourth.tabId)).toBe(true);

        expect(tabContainer.getSelectedTabId()).toBe(fourth.tabId);
        expect(tabContainer.getTabIndexById(fourth.tabId)).toBe(3);
        expect(tabsList.scrollLeft).toBe(80);

        expect(tabContainer.moveTabToIndex(fourth.tabId, 1)).toBe(true);

        expect(tabContainer.getTabDescriptors().map((descriptor) => descriptor.label)).toEqual([
            "One",
            "Four",
            "Two",
            "Three"
        ]);
        expect(tabsList.scrollLeft).toBe(0);

        let fourthRect = findTabElement(root, fourth.tabId).getBoundingClientRect();
        let listRect = tabsList.getBoundingClientRect();
        expect(fourthRect.left - listRect.left).toBe(80);
    });

    it("does not oscillate when the selected tab is wider than the visible strip", () => {
        let tabContainer = new TabContainer();
        tabContainer.addTab(null, {title: "One", select: false});
        tabContainer.addTab(null, {title: "Two", select: false});
        let selected = tabContainer.addTab(null, {title: "Three"});

        appendRoot(tabContainer);
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = document.getElementById(tabContainer.getId());
        let tabsList = root.querySelector("[data-ym-role=\"tabs-list\"]");

        defineLayoutMetric(tabsList, "clientWidth", 60);
        defineLayoutMetric(tabsList, "scrollWidth", 360);
        tabsList.scrollLeft = 240;

        tabsList.getBoundingClientRect = () => ({
            left: 0,
            right: 60,
            top: 0,
            bottom: 24,
            width: 60,
            height: 24
        });

        Array.from(root.querySelectorAll("[data-ym-role=\"tab-root\"]")).forEach((element, index) => {
            element.getBoundingClientRect = () => {
                let left = (index * 120) - tabsList.scrollLeft;
                return {
                    left: left,
                    right: left + 120,
                    top: 0,
                    bottom: 24,
                    width: 120,
                    height: 24
                };
            };
        });

        tabContainer.transform(tabContainer);
        expect(tabContainer.getSelectedTabId()).toBe(selected.tabId);
        expect(tabsList.scrollLeft).toBe(240);

        tabContainer.transform(tabContainer);
        expect(tabsList.scrollLeft).toBe(240);
    });

});
