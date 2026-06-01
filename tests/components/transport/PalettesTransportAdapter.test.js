// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import BusRouter from "../../../src/bus/BusRouter.js";
import Frame from "../../../src/components/Frame.js";
import Palettes from "../../../src/components/Palettes.js";
import {
    PALETTES_INTENT_FAMILY,
    PALETTES_INTENT_ROOM,
    PALETTES_MOVE_SLOT,
    PALETTES_RESIZE_PANEL,
    PALETTES_RESIZE_SLOT,
    PALETTES_SELECT_SLOT,
    PALETTES_SET_SIZE_MODE,
    PALETTES_TRANSFER_SLOT,
    PALETTES_TOGGLE_SLOT_SELECTION,
    resolvePalettesIntentDescriptor
} from "../../../src/components/PalettesIntentNames.js";
import Slot from "../../../src/components/Slot.js";
import PalettesTransportAdapter from "../../../src/components/transport/PalettesTransportAdapter.js";

function createSlot(id) {
    let slot = new Slot();
    slot.setId(id);
    return slot;
}

function createPalettes(slotIds = []) {
    let palettes = new Palettes();
    for (let i = 0; i < slotIds.length; i++) {
        palettes.add(createSlot(slotIds[i]));
    }
    return palettes;
}

function slotIds(palettes) {
    return palettes.getSlots().map((slot) => slot.getId());
}

describe("PalettesTransportAdapter", () => {

    it("propagates the runtime sender to the component root", () => {
        let palettes = new Palettes();
        let adapter = new PalettesTransportAdapter(palettes);
        let sender = {
            sendMessage() {
            }
        };

        expect(adapter.setSender(sender)).toBe(sender);
        expect(palettes.getSender()).toBe(sender);

        adapter.setSender(null);
        expect(palettes.getSender()).toBe(null);
    });

    it("declares palette operations as generic semantic commands", () => {
        expect(PALETTES_INTENT_ROOM).toBe(null);
        [
            PALETTES_MOVE_SLOT,
            PALETTES_TRANSFER_SLOT,
            PALETTES_SELECT_SLOT,
            PALETTES_TOGGLE_SLOT_SELECTION,
            PALETTES_SET_SIZE_MODE,
            PALETTES_RESIZE_SLOT,
            PALETTES_RESIZE_PANEL
        ].forEach((name) => {
            expect(resolvePalettesIntentDescriptor(name)).toEqual({
                family: PALETTES_INTENT_FAMILY,
                semantic: "semantic",
                transient: false,
                recordable: true,
                replayable: true
            });
        });

        let adapter = new PalettesTransportAdapter(new Palettes());
        [
            PALETTES_MOVE_SLOT,
            PALETTES_TRANSFER_SLOT,
            PALETTES_SELECT_SLOT,
            PALETTES_TOGGLE_SLOT_SELECTION,
            PALETTES_SET_SIZE_MODE,
            PALETTES_RESIZE_SLOT,
            PALETTES_RESIZE_PANEL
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

    it("moves slots through the Palettes root api by slot id and target index", () => {
        let palettes = createPalettes(["slot-a", "slot-b", "slot-c"]);
        let adapter = new PalettesTransportAdapter(palettes);

        let handled = adapter.getTransportHandlers().accept[PALETTES_MOVE_SLOT]({
            meta: {
                slotId: "slot-c",
                toIndex: 0
            }
        });

        expect(handled).toBe(true);
        expect(slotIds(palettes)).toEqual(["slot-c", "slot-a", "slot-b"]);
    });

    it("moves slots through root api source/target slot references", () => {
        let palettes = createPalettes(["slot-a", "slot-b", "slot-c"]);
        let adapter = new PalettesTransportAdapter(palettes);

        let handled = adapter.getTransportHandlers().accept[PALETTES_MOVE_SLOT]({
            meta: {
                sourceSlotId: "slot-a",
                targetSlotId: "slot-c",
                position: "after"
            }
        });

        expect(handled).toBe(true);
        expect(slotIds(palettes)).toEqual(["slot-b", "slot-c", "slot-a"]);
    });

    it("transfers slots through root api source palette target identity", () => {
        let frame = new Frame();
        let left = createPalettes(["left-a", "left-b"]);
        let right = createPalettes(["right-a"]);
        left.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "leftPalettes",
            room: "workspace.panels"
        });
        right.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "rightPalettes",
            room: "workspace.panels"
        });
        frame.add(left);
        frame.add(right);
        let adapter = new PalettesTransportAdapter(right);

        let handled = adapter.getTransportHandlers().accept[PALETTES_TRANSFER_SLOT]({
            meta: {
                source: {
                    pluginId: "Palettes",
                    instanceId: "leftPalettes"
                },
                slotId: "left-b",
                toIndex: 1
            }
        });

        expect(handled).toBe(true);
        expect(slotIds(left)).toEqual(["left-a"]);
        expect(slotIds(right)).toEqual(["right-a", "left-b"]);
    });

    it("rejects legacy move slot aliases", () => {
        let palettes = createPalettes(["slot-a", "slot-b", "slot-c"]);
        let adapter = new PalettesTransportAdapter(palettes);
        let handler = adapter.getTransportHandlers().accept[PALETTES_MOVE_SLOT];

        expect(handler({
            meta: {
                fromIndex: 2,
                toIndex: 0
            }
        })).toBe(false);
        expect(handler({
            meta: {
                sourceSlotId: "slot-c",
                toIndex: 0
            }
        })).toBe(false);
        expect(handler({
            meta: {
                slotId: "slot-c",
                index: 0
            }
        })).toBe(false);
        expect(slotIds(palettes)).toEqual(["slot-a", "slot-b", "slot-c"]);
    });

    it("selects and toggles slots through the Palettes root api", () => {
        let palettes = createPalettes(["slot-a", "slot-b"]);
        let adapter = new PalettesTransportAdapter(palettes);

        expect(adapter.getTransportHandlers().accept[PALETTES_SELECT_SLOT]({
            meta: {
                slotId: "slot-a"
            }
        })).toBe(true);
        expect(palettes.getSelectedSlotId()).toBe("slot-a");

        expect(adapter.getTransportHandlers().accept[PALETTES_TOGGLE_SLOT_SELECTION]({
            meta: {
                slotId: "slot-a"
            }
        })).toBe(true);
        expect(palettes.getSelectedSlotId()).toBe(null);
    });

    it("sets panel size mode through the Palettes root api", () => {
        let palettes = createPalettes(["slot-a"]);
        let adapter = new PalettesTransportAdapter(palettes);

        expect(adapter.getTransportHandlers().accept[PALETTES_SET_SIZE_MODE]({
            meta: {
                sizeMode: "min"
            }
        })).toBe(true);
        expect(palettes.getSizeMode()).toBe("min");

        expect(adapter.getTransportHandlers().accept[PALETTES_SET_SIZE_MODE]({
            meta: {}
        })).toBe(false);
        expect(palettes.getSizeMode()).toBe("min");
    });

    it("resizes slots through the Palettes root api", () => {
        let palettes = createPalettes(["slot-a"]);
        let adapter = new PalettesTransportAdapter(palettes);

        expect(adapter.getTransportHandlers().accept[PALETTES_RESIZE_SLOT]({
            meta: {
                slotId: "slot-a",
                heightPx: 214.4
            }
        })).toBe(true);
        expect(palettes.getSlotHeightPx("slot-a")).toBe(214);

        expect(adapter.getTransportHandlers().accept[PALETTES_RESIZE_SLOT]({
            meta: {
                slotId: "slot-a",
                heightPx: 12
            }
        })).toBe(true);
        expect(palettes.getSlotHeightPx("slot-a")).toBe(82);

        expect(adapter.getTransportHandlers().accept[PALETTES_RESIZE_SLOT]({
            meta: {
                slotId: "slot-a",
                heightPx: "tall"
            }
        })).toBe(false);
        expect(palettes.getSlotHeightPx("slot-a")).toBe(82);

        expect(adapter.getTransportHandlers().accept[PALETTES_RESIZE_SLOT]({
            meta: {
                slotId: "slot-a"
            }
        })).toBe(false);
        expect(palettes.getSlotHeightPx("slot-a")).toBe(82);
    });

    it("resizes panels through the Palettes root api", () => {
        let palettes = createPalettes(["slot-a"]);
        let adapter = new PalettesTransportAdapter(palettes);

        expect(adapter.getTransportHandlers().accept[PALETTES_RESIZE_PANEL]({
            meta: {
                widthPx: 336.4
            }
        })).toBe(true);
        expect(palettes.getPanelWidthPx()).toBe(336);

        expect(adapter.getTransportHandlers().accept[PALETTES_RESIZE_PANEL]({
            meta: {
                widthPx: 42
            }
        })).toBe(true);
        expect(palettes.getPanelWidthPx()).toBe(160);

        expect(adapter.getTransportHandlers().accept[PALETTES_RESIZE_PANEL]({
            meta: {
                widthPx: "wide"
            }
        })).toBe(false);
        expect(palettes.getPanelWidthPx()).toBe(160);

        expect(adapter.getTransportHandlers().accept[PALETTES_RESIZE_PANEL]({
            meta: {}
        })).toBe(false);
        expect(palettes.getPanelWidthPx()).toBe(160);
    });

    it("rejects non-canonical intent payload locations", () => {
        let palettes = createPalettes(["slot-a"]);
        let adapter = new PalettesTransportAdapter(palettes);

        expect(adapter.getTransportHandlers().accept[PALETTES_SET_SIZE_MODE]({
            payload: {
                sizeMode: "max"
            }
        })).toBe(false);
        expect(adapter.getTransportHandlers().accept[PALETTES_SET_SIZE_MODE]({
            sizeMode: "max"
        })).toBe(false);
        expect(adapter.getTransportHandlers().accept[PALETTES_RESIZE_SLOT]({
            payload: {
                slotId: "slot-a",
                heightPx: 220
            }
        })).toBe(false);
        expect(adapter.getTransportHandlers().accept[PALETTES_RESIZE_PANEL]({
            payload: {
                widthPx: 330
            }
        })).toBe(false);
        expect(palettes.getSizeMode()).not.toBe("max");
        expect(palettes.getSlotHeightPx("slot-a")).toBe(null);
        expect(palettes.getPanelWidthPx()).toBe(null);
    });

    it("routes repeated palettes independently through runtime target identity", () => {
        let left = createPalettes(["left-a", "left-b"]);
        let right = createPalettes(["right-a", "right-b"]);
        left.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "leftPalettes",
            room: "workspace.panels",
            transport: {
                accept: {
                    [PALETTES_MOVE_SLOT]: {
                        family: PALETTES_INTENT_FAMILY
                    }
                }
            }
        });
        right.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "rightPalettes",
            room: "workspace.panels",
            transport: {
                accept: {
                    [PALETTES_MOVE_SLOT]: {
                        family: PALETTES_INTENT_FAMILY
                    }
                }
            }
        });
        let router = new BusRouter();

        router.registerPlugin(new PalettesTransportAdapter(left));
        router.registerPlugin(new PalettesTransportAdapter(right));
        router.dispatch({
            name: PALETTES_MOVE_SLOT,
            family: PALETTES_INTENT_FAMILY,
            room: "workspace.panels",
            meta: {
                target: {
                    pluginId: "Palettes",
                    instanceId: "rightPalettes"
                },
                slotId: "right-b",
                toIndex: 0
            }
        });

        expect(slotIds(left)).toEqual(["left-a", "left-b"]);
        expect(slotIds(right)).toEqual(["right-b", "right-a"]);
    });

    it("routes palette-to-palette transfer to the target owner while resolving source by identity", () => {
        let frame = new Frame();
        let left = createPalettes(["left-a", "left-b"]);
        let right = createPalettes(["right-a"]);
        left.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "leftPalettes",
            room: "workspace.panels",
            transport: {
                accept: {
                    [PALETTES_TRANSFER_SLOT]: {
                        family: PALETTES_INTENT_FAMILY
                    }
                }
            }
        });
        right.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "rightPalettes",
            room: "workspace.panels",
            transport: {
                accept: {
                    [PALETTES_TRANSFER_SLOT]: {
                        family: PALETTES_INTENT_FAMILY
                    }
                }
            }
        });
        frame.add(left);
        frame.add(right);
        let router = new BusRouter();

        router.registerPlugin(new PalettesTransportAdapter(left));
        router.registerPlugin(new PalettesTransportAdapter(right));
        router.dispatch({
            name: PALETTES_TRANSFER_SLOT,
            family: PALETTES_INTENT_FAMILY,
            room: "workspace.panels",
            meta: {
                target: {
                    pluginId: "Palettes",
                    instanceId: "rightPalettes"
                },
                source: {
                    pluginId: "Palettes",
                    instanceId: "leftPalettes"
                },
                slotId: "left-b",
                toIndex: 1
            }
        });

        expect(slotIds(left)).toEqual(["left-a"]);
        expect(slotIds(right)).toEqual(["right-a", "left-b"]);
    });

});
