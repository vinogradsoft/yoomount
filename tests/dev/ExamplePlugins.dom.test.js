// @vitest-environment jsdom

import fs from "node:fs";
import vm from "node:vm";
import {afterEach, describe, expect, it, vi} from "vitest";
import PluginUI from "../../src/components/ui/PluginUI.js";

function loadPlugin(file, factory) {
    let source = fs.readFileSync(new URL("../../examples/plugins/" + file, import.meta.url), "utf8");
    return vm.runInNewContext(source + "\n" + factory + ".createPlugin()", {document, console});
}

function createComponent(plugin) {
    let inserted = false;
    let ui = new PluginUI();
    let component = {
        getId: () => "example-plugin",
        getPlugin: () => plugin,
        getHtml: () => ui.getHtml(component),
        isDocumentInserted: () => inserted,
        insertToDocument: () => { inserted = true; },
        removeFromDocument: () => { inserted = false; }
    };
    ui.createHtml(component);
    return component;
}

afterEach(() => {
    document.body.innerHTML = "";
});

describe("classic example plugins without jQuery", () => {
    it("selects the requested option and publishes command progress", () => {
        let plugin = loadPlugin("plugVis.js", "PlugVis");
        let component = createComponent(plugin);
        plugin.init(component);
        plugin.setSender({sendMessage: vi.fn()});

        for (let [name, value] of [["COMMAND", "1"], ["COMMAND1", "2"], ["COMMAND2", "3"]]) {
            plugin.accept({name});
            expect(component.getHtml().querySelector("select").value).toBe(value);
        }
        expect(plugin.sender.sendMessage.mock.calls.map(([message]) => message.body.name)).toEqual([
            "COMMANDProgress", "COMMANDComplite",
            "COMMANDProgress", "COMMANDComplite",
            "COMMANDProgress", "COMMANDComplite"
        ]);
    });

    for (let [file, factory, overlayId] of [
        ["plugVis_1.js", "PeenTool", "g2"],
        ["plugVis_2.js", "PeenTool2", "g1"]
    ]) {
        describe(factory, () => {
            it("handles an empty tool view during visibility changes", () => {
                let plugin = loadPlugin(file, factory);
                let component = createComponent(plugin);
                let event = {getSource: () => component};

                plugin.componentVisible(event);
                expect(component.isDocumentInserted()).toBe(true);
                plugin.componentHiden(event);
                expect(component.isDocumentInserted()).toBe(false);
                expect(document.body.children).toHaveLength(0);
            });

            it("restores the same content and input state after hide and show", () => {
                let plugin = loadPlugin(file, factory);
                plugin.getHtml = () => "<div><input></div>";
                let component = createComponent(plugin);
                let element = component.getHtml();
                element.querySelector("input").value = "draft";
                let event = {getSource: () => component};

                plugin.componentVisible(event);
                expect(element.isConnected).toBe(true);
                plugin.componentHiden(event);
                expect(element.isConnected).toBe(false);
                plugin.componentVisible(event);
                expect(component.getHtml()).toBe(element);
                expect(element.querySelector("input").value).toBe("draft");
                expect(document.querySelectorAll("#example-plugin")).toHaveLength(1);
            });

            it("highlights every page and detaches listeners when deactivated", () => {
                let plugin = loadPlugin(file, factory);
                document.body.innerHTML = '<div class="cmln-tab-page"></div><div class="cmln-tab-page"></div>';
                let pages = document.querySelectorAll(".cmln-tab-page");
                plugin.onEventListeners();
                plugin.onEventListeners();

                for (let page of pages) {
                    page.dispatchEvent(new MouseEvent("mouseenter"));
                    expect(document.querySelectorAll("#" + overlayId)).toHaveLength(1);
                    page.dispatchEvent(new MouseEvent("mouseleave"));
                    expect(document.getElementById(overlayId)).toBeNull();
                }
                plugin.offEventListeners();
                pages[0].dispatchEvent(new MouseEvent("mouseenter"));
                expect(document.getElementById(overlayId)).toBeNull();
            });
        });
    }
});
