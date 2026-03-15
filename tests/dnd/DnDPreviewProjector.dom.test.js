// @vitest-environment jsdom

import {afterEach, describe, expect, it} from "vitest";
import DnDPreviewProjector from "../../src/dnd/DnDPreviewProjector.js";

afterEach(() => {
    document.body.innerHTML = "";
});

describe("DnDPreviewProjector", () => {

    it("inserts an inline clone before the resolved target anchor and clears it", () => {
        let projector = new DnDPreviewProjector();
        let tabs = document.createElement("div");
        let source = document.createElement("div");
        let targetRoot = document.createElement("div");
        let target = document.createElement("div");

        tabs.setAttribute("data-ym-role", "tabs-list");
        source.setAttribute("data-ym-role", "tab-root");
        source.id = "tab-source";
        source.textContent = "Source";
        targetRoot.setAttribute("data-ym-role", "tab-root");
        targetRoot.id = "tab-target-root";
        target.setAttribute("data-ym-role", "tab-drop-target");
        targetRoot.appendChild(target);
        tabs.append(source, targetRoot);
        document.body.appendChild(tabs);

        let sourceElements = new Map([
            ["tab:ctx-a", new Set([source])]
        ]);
        let targetEntries = [
            {
                id: "tab-target:ctx-b",
                element: target
            }
        ];

        projector.render({
            session: {
                sourceId: "tab:ctx-a"
            },
            activeEntry: {
                id: "tab-target:ctx-b",
                decision: {
                    accepted: true,
                    meta: {
                        preview: {
                            mode: "inline-source-clone",
                            targetId: "tab-target:ctx-b",
                            insert: "before-target",
                            className: "cmln-dnd-inline-preview cmln-dnd-tab-preview",
                            anchorClosestRole: "tab-root"
                        }
                    }
                }
            },
            sourceElements,
            targetEntries
        });

        let preview = tabs.querySelector("[data-ym-dnd-preview=\"true\"]");
        expect(preview).not.toBe(null);
        expect(preview.classList.contains("cmln-dnd-tab-preview")).toBe(true);
        expect(preview.getAttribute("id")).toBe(null);
        expect(tabs.children[1]).toBe(preview);

        projector.clear();
        expect(tabs.querySelector("[data-ym-dnd-preview=\"true\"]")).toBe(null);
    });

    it("supports composite previews with multiple target anchors", () => {
        let projector = new DnDPreviewProjector();
        let tabs = document.createElement("div");
        let source = document.createElement("div");
        let tabEnd = document.createElement("div");
        let workspace = document.createElement("div");

        tabs.setAttribute("data-ym-role", "tabs-list");
        source.setAttribute("data-ym-role", "slot-root");
        source.id = "slot-source";
        source.textContent = "Palette item";
        tabEnd.setAttribute("data-ym-role", "tabs-end-drop");
        workspace.setAttribute("data-ym-role", "workspace-container");
        document.body.append(tabs, workspace);
        tabs.append(source, tabEnd);

        let sourceElements = new Map([
            ["slot:alpha", new Set([source])]
        ]);
        let targetEntries = [
            {
                id: "pane:tab-end",
                element: tabEnd
            },
            {
                id: "pane:workspace",
                element: workspace
            }
        ];

        projector.render({
            session: {
                sourceId: "slot:alpha"
            },
            activeEntry: {
                id: "pane:workspace",
                decision: {
                    accepted: true,
                    meta: {
                        preview: {
                            mode: "composite",
                            items: [
                                {
                                    mode: "html-fragment",
                                    targetId: "pane:tab-end",
                                    insert: "before-target",
                                    className: "tab-preview",
                                    html: "<div class=\"ghost-tab\">Ghost</div>"
                                },
                                {
                                    mode: "html-fragment",
                                    targetId: "pane:workspace",
                                    insert: "append-to-target",
                                    className: "workspace-preview",
                                    html: "<div class=\"ghost-pane\">Workspace</div>"
                                }
                            ]
                        }
                    }
                }
            },
            sourceElements,
            targetEntries
        });

        expect(tabs.querySelector(".ghost-tab")).not.toBe(null);
        expect(workspace.querySelector(".ghost-pane")).not.toBe(null);

        projector.clear();
        expect(tabs.querySelector(".ghost-tab")).toBe(null);
        expect(workspace.querySelector(".ghost-pane")).toBe(null);
    });

    it("supports selector-based preview anchors without registered leaf targets", () => {
        let projector = new DnDPreviewProjector();
        let source = document.createElement("div");
        let list = document.createElement("div");
        let slot = document.createElement("div");

        source.id = "slot-source";
        source.setAttribute("data-ym-role", "slot-root");
        source.textContent = "Palette item";
        list.setAttribute("data-ym-role", "panel-slots");
        slot.id = "slot-b";
        slot.setAttribute("data-ym-role", "slot-root");
        list.appendChild(slot);
        document.body.append(source, list);

        projector.render({
            session: {
                sourceId: "slot:alpha"
            },
            activeEntry: {
                id: "palettes:list",
                decision: {
                    accepted: true,
                    meta: {
                        preview: {
                            mode: "inline-source-clone",
                            targetSelector: "[id=\"slot-b\"]",
                            insert: "before-target",
                            className: "slot-preview",
                            anchorClosestRole: "slot-root"
                        }
                    }
                }
            },
            sourceElements: new Map([
                ["slot:alpha", new Set([source])]
            ]),
            targetEntries: [
                {
                    id: "palettes:list",
                    element: list
                }
            ]
        });

        let preview = list.querySelector(".slot-preview");
        expect(preview).not.toBe(null);
        expect(list.firstChild).toBe(preview);
        projector.clear();
    });

    it("scrolls vertically to the end for append previews with vertical axis", () => {
        let projector = new DnDPreviewProjector();
        let source = document.createElement("div");
        let list = document.createElement("div");

        source.id = "slot-source";
        source.setAttribute("data-ym-role", "slot-root");
        source.textContent = "Palette item";
        list.setAttribute("data-ym-role", "panel-slots");

        Object.defineProperty(list, "scrollHeight", {
            configurable: true,
            value: 420
        });
        Object.defineProperty(list, "scrollTop", {
            configurable: true,
            writable: true,
            value: 0
        });

        document.body.append(source, list);

        projector.render({
            session: {
                sourceId: "slot:alpha"
            },
            activeEntry: {
                id: "palettes:list",
                decision: {
                    accepted: true,
                    meta: {
                        preview: {
                            mode: "inline-source-clone",
                            targetId: "palettes:list",
                            insert: "append-to-target",
                            className: "slot-preview",
                            hideSourceInFlow: true,
                            scrollIntoView: "end",
                            scrollAxis: "vertical"
                        }
                    }
                }
            },
            sourceElements: new Map([
                ["slot:alpha", new Set([source])]
            ]),
            targetEntries: [
                {
                    id: "palettes:list",
                    element: list
                }
            ]
        });

        expect(list.scrollTop).toBe(420);
        projector.clear();
    });

});
