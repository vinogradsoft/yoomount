// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import SplitPane from "../../../src/components/SplitPane.js";
import {
    resolveSplitPaneIntentDescriptor,
    SPLIT_PANE_INTENT_FAMILY,
    SPLIT_PANE_INSERT_PANE,
    SPLIT_PANE_REMOVE_PANE,
    SPLIT_PANE_RESIZE,
    SPLIT_PANE_SET_PANE_VISIBILITY,
    SPLIT_PANE_SET_ORIENTATION
} from "../../../src/components/SplitPaneIntentNames.js";
import SplitPaneTransportAdapter from "../../../src/components/transport/SplitPaneTransportAdapter.js";

describe("SplitPaneTransportAdapter", () => {

    it("declares split pane operations as semantic commands", () => {
        [
            SPLIT_PANE_RESIZE,
            SPLIT_PANE_SET_ORIENTATION,
            SPLIT_PANE_INSERT_PANE,
            SPLIT_PANE_REMOVE_PANE,
            SPLIT_PANE_SET_PANE_VISIBILITY
        ].forEach((name) => {
            expect(resolveSplitPaneIntentDescriptor(name)).toEqual({
                family: SPLIT_PANE_INTENT_FAMILY,
                semantic: "semantic",
                transient: false,
                recordable: true,
                replayable: true
            });
        });

        let adapter = new SplitPaneTransportAdapter(new SplitPane());
        [
            SPLIT_PANE_RESIZE,
            SPLIT_PANE_SET_ORIENTATION,
            SPLIT_PANE_INSERT_PANE,
            SPLIT_PANE_REMOVE_PANE,
            SPLIT_PANE_SET_PANE_VISIBILITY
        ].forEach((name) => {
            expect(adapter.getTransportMessageDescriptors().accept[name]).toMatchObject({
                family: "command",
                semantic: "semantic",
                transient: false,
                recordable: true,
                replayable: true
            });
        });
    });

    it("inserts and removes panes through the root api", () => {
        let splitPane = new SplitPane();
        let adapter = new SplitPaneTransportAdapter(splitPane);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[SPLIT_PANE_INSERT_PANE]({
            meta: {
                index: 1,
                pane: {
                    id: "preview",
                    sizePx: 300,
                    minSizePx: 180,
                    maxSizePx: 640
                }
            }
        })).toBe(true);
        expect(splitPane.getPaneIds()).toEqual(["start", "preview", "end"]);
        expect(splitPane.getPaneDescriptor("preview")).toMatchObject({
            id: "preview",
            sizePx: 300,
            minSizePx: 180,
            maxSizePx: 640
        });

        expect(handlers[SPLIT_PANE_INSERT_PANE]({
            meta: {
                index: 1,
                pane: {
                    id: "preview",
                    sizePx: 300,
                    minSizePx: 180,
                    maxSizePx: 640
                }
            }
        })).toBe(true);

        expect(handlers[SPLIT_PANE_REMOVE_PANE]({
            meta: {
                paneId: "preview"
            }
        })).toBe(true);
        expect(splitPane.getPaneIds()).toEqual(["start", "end"]);
    });

    it("resizes and orients split panes through the root api", () => {
        let splitPane = new SplitPane();
        let adapter = new SplitPaneTransportAdapter(splitPane);

        expect(adapter.getTransportHandlers().accept[SPLIT_PANE_RESIZE]({
            meta: {
                paneSizes: [{
                    paneId: "start",
                    sizePx: 360.4
                }]
            }
        })).toBe(true);
        expect(splitPane.getPrimarySizePx()).toBe(360);

        expect(adapter.getTransportHandlers().accept[SPLIT_PANE_SET_ORIENTATION]({
            meta: {
                orientation: "vertical"
            }
        })).toBe(true);
        expect(splitPane.getOrientation()).toBe("vertical");

        expect(adapter.getTransportHandlers().accept[SPLIT_PANE_RESIZE]({
            meta: {
                paneSizes: [{
                    paneId: "start",
                    sizePx: "wide"
                }]
            }
        })).toBe(false);
        expect(splitPane.getPrimarySizePx()).toBe(360);

        expect(adapter.getTransportHandlers().accept[SPLIT_PANE_SET_ORIENTATION]({
            meta: {
                orientation: "diagonal"
            }
        })).toBe(false);
        expect(splitPane.getOrientation()).toBe("vertical");
    });

    it("sets pane visibility through the root api", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "left-reveal",
                sizePx: 0,
                minSizePx: 0
            }, {
                id: "workspace",
                minSizePx: 320
            }, {
                id: "right-reveal",
                sizePx: 320,
                minSizePx: 0
            }]
        });
        let adapter = new SplitPaneTransportAdapter(splitPane);
        let setVisibility = adapter.getTransportHandlers().accept[SPLIT_PANE_SET_PANE_VISIBILITY];

        expect(setVisibility({
            meta: {
                paneId: "right-reveal",
                visible: false
            }
        })).toBe(true);
        expect(splitPane.getPaneSizePx("right-reveal")).toBe(0);
        expect(setVisibility({
            meta: {
                paneId: "right-reveal",
                visible: false
            }
        })).toBe(true);
        expect(setVisibility({
            meta: {
                paneId: "right-reveal",
                visible: true
            }
        })).toBe(true);
        expect(splitPane.getPaneSizePx("right-reveal")).toBe(320);
        expect(setVisibility({
            meta: {
                paneId: "left-reveal",
                visible: true,
                sizePx: 180
            }
        })).toBe(true);
        expect(splitPane.getPaneSizePx("left-reveal")).toBe(180);
        expect(setVisibility({
            meta: {
                paneId: "left-reveal",
                visible: true,
                sizePx: 180
            }
        })).toBe(true);

        expect(splitPane.setPaneSizePx("left-reveal", 140)).toBe(true);
        expect(setVisibility({
            meta: {
                paneId: "left-reveal",
                visible: false
            }
        })).toBe(true);
        expect(setVisibility({
            meta: {
                paneId: "left-reveal",
                visible: true,
                fallbackSizePx: 320
            }
        })).toBe(true);
        expect(splitPane.getPaneSizePx("left-reveal")).toBe(140);
        expect(setVisibility({
            meta: {
                paneId: "left-reveal",
                visible: true,
                fallbackSizePx: 320
            }
        })).toBe(true);
        expect(splitPane.getPaneSizePx("left-reveal")).toBe(140);
        expect(setVisibility({
            meta: {
                paneId: "left-reveal",
                visible: true,
                sizePx: 320
            }
        })).toBe(true);
        expect(splitPane.getPaneSizePx("left-reveal")).toBe(320);

        expect(setVisibility({
            meta: {
                paneId: "workspace",
                visible: false
            }
        })).toBe(false);
        expect(setVisibility({
            meta: {
                paneId: "left-reveal",
                visible: true,
                sizePx: "wide"
            }
        })).toBe(false);
        expect(setVisibility({
            meta: {
                paneId: "left-reveal",
                visible: true,
                fallbackSizePx: "wide"
            }
        })).toBe(false);
    });

    it("normalizes resize commands through component size constraints", () => {
        let splitPane = new SplitPane({
            minStartSizePx: 160,
            maxStartSizePx: 420
        });
        let adapter = new SplitPaneTransportAdapter(splitPane);
        let resize = adapter.getTransportHandlers().accept[SPLIT_PANE_RESIZE];

        expect(resize({
            meta: {
                paneSizes: [{
                    paneId: "start",
                    sizePx: 100
                }]
            }
        })).toBe(true);
        expect(splitPane.getPrimarySizePx()).toBe(160);

        expect(resize({
            meta: {
                paneSizes: [{
                    paneId: "start",
                    sizePx: 100
                }]
            }
        })).toBe(true);
        expect(splitPane.getPrimarySizePx()).toBe(160);

        expect(resize({
            meta: {
                paneSizes: [{
                    paneId: "start",
                    sizePx: 999
                }]
            }
        })).toBe(true);
        expect(splitPane.getPrimarySizePx()).toBe(420);
    });

    it("rejects non-canonical intent payload locations", () => {
        let splitPane = new SplitPane();
        let adapter = new SplitPaneTransportAdapter(splitPane);

        expect(adapter.getTransportHandlers().accept[SPLIT_PANE_RESIZE]({
            payload: {
                paneSizes: [{
                    paneId: "start",
                    sizePx: 360
                }]
            }
        })).toBe(false);
        expect(adapter.getTransportHandlers().accept[SPLIT_PANE_SET_ORIENTATION]({
            orientation: "vertical"
        })).toBe(false);
        expect(adapter.getTransportHandlers().accept[SPLIT_PANE_INSERT_PANE]({
            payload: {
                pane: {
                    id: "preview"
                }
            }
        })).toBe(false);
        expect(adapter.getTransportHandlers().accept[SPLIT_PANE_REMOVE_PANE]({
            paneId: "start"
        })).toBe(false);
        expect(adapter.getTransportHandlers().accept[SPLIT_PANE_SET_PANE_VISIBILITY]({
            payload: {
                paneId: "start",
                visible: false
            }
        })).toBe(false);
        expect(splitPane.getPrimarySizePx()).toBe(null);
        expect(splitPane.getOrientation()).toBe("horizontal");
    });

});
