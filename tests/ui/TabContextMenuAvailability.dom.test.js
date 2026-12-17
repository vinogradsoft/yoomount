// @vitest-environment jsdom

import {afterEach, describe, expect, it, vi} from "vitest";
import TabbedPane from "../../src/components/TabbedPane.js";
import TopBar from "../../src/components/TopBar.js";

vi.unmock("../../src/components/ui/TabUI.js");
vi.unmock("../../src/components/ui/TabContainerUI.js");

let mounted = [];
afterEach(() => {
    for (let component of mounted.reverse()) component.removeFromDocument();
    mounted = [];
    document.body.innerHTML = "";
});

function contextMenu(element) {
    element.dispatchEvent(new MouseEvent("contextmenu", {bubbles: true, cancelable: true, clientX: 24, clientY: 18}));
}

describe("tab context menu availability", () => {
    it.each(["owner", "ancestor", "inactive-tab"])("dismisses the popup when hidden by %s and only reopens on a new request", mode => {
        let tabs = new TabbedPane();
        tabs.openContext({contextId: "a", title: "Alpha"});
        tabs.openContext({contextId: "b", title: "Beta", select: false});
        let container = tabs.getTabContainer();
        let rootOwner, hide, show;
        if (mode === "inactive-tab") {
            rootOwner = new TabbedPane();
            rootOwner.openContext({contextId: "workspace", title: "Workspace", content: tabs});
            rootOwner.openContext({contextId: "other", title: "Other", content: new TopBar(), select: false});
            hide = () => rootOwner.selectContext("other");
            show = () => rootOwner.selectContext("workspace");
        } else {
            rootOwner = new TopBar();
            rootOwner.add(tabs);
            let hiddenOwner = mode === "owner" ? container : rootOwner;
            hide = () => hiddenOwner.setVisible(false);
            show = () => hiddenOwner.setVisible(true);
        }
        document.body.append(rootOwner.getHtml().get());
        rootOwner.insertToDocument(); mounted.push(rootOwner);
        let tab = container.getTabById("a").getHtml().get();
        contextMenu(tab);
        let close = document.querySelector('[data-ym-tab-context-menu-command="close"]');
        expect(close).not.toBeNull();

        hide();

        expect(container.isUiAvailable()).toBe(false);
        expect(document.querySelector("[data-ym-tab-context-menu]")).toBeNull();
        close.click();
        contextMenu(tab);
        expect(tabs.getContextDescriptors()).toHaveLength(2);
        expect(document.querySelector("[data-ym-tab-context-menu]")).toBeNull();

        show();
        expect(container.isUiAvailable()).toBe(true);
        expect(document.querySelector("[data-ym-tab-context-menu]")).toBeNull();
        contextMenu(tab);
        document.querySelector('[data-ym-tab-context-menu-command="close"]').click();
        expect(tabs.getContextDescriptorById("a")).toBeNull();
        expect(tabs.getContextDescriptors()).toHaveLength(1);
    });
});
