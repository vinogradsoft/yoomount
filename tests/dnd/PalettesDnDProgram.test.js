// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Palettes from "../../src/components/Palettes.js";
import Slot from "../../src/components/Slot.js";
import PalettesDnDProgram from "../../src/dnd/PalettesDnDProgram.js";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "../../src/dnd/DnDConstants.js";

function createSlot(id, pluginId, label = pluginId) {
    let slot = new Slot();
    slot.setId(id);
    slot.setPluginId(pluginId);
    slot.setLabel(label);
    return slot;
}

describe("PalettesDnDProgram", () => {

    it("exposes one stable list zone for resolved vertical reorder", () => {
        let palettes = new Palettes();
        palettes.setId("palettes-1");
        palettes.add(createSlot("slot-a", "Alpha"));
        palettes.add(createSlot("slot-b", "Beta"));

        let program = new PalettesDnDProgram();
        let surfaces = program.getSurfaces(palettes);

        expect(surfaces.map((surface) => surface.getRole())).toEqual(["palette-slots"]);
        expect(surfaces.map((surface) => surface.getGroupId())).toEqual(["palettes:palettes-1"]);
    });

    it("accepts and drops slot reorder through the palette owner", () => {
        document.body.innerHTML = [
            '<div id="palettes-1">',
            '  <div data-ym-role="panel-slots">',
            '    <div id="slot-a"></div>',
            '    <div id="slot-b"></div>',
            '    <div id="slot-c"></div>',
            '  </div>',
            '</div>'
        ].join("");

        let palettes = new Palettes();
        palettes.setId("palettes-1");
        palettes.add(createSlot("slot-a", "Alpha"));
        palettes.add(createSlot("slot-b", "Beta"));
        palettes.add(createSlot("slot-c", "Gamma"));

        let program = new PalettesDnDProgram();
        let surfaces = program.getSurfaces(palettes);
        let slotTarget = surfaces[0].toTargetSpec();
        let session = {
            id: "palette-session-1",
            payload: {
                type: DND_CONTENT_TYPES.PLUGIN_SLOT,
                data: {
                    slotId: "slot-a",
                    pluginId: "Alpha",
                    label: "Alpha"
                }
            }
        };

        document.getElementById("slot-a").getBoundingClientRect = () => ({
            top: 0,
            height: 60
        });
        document.getElementById("slot-b").getBoundingClientRect = () => ({
            top: 70,
            height: 60
        });
        document.getElementById("slot-c").getBoundingClientRect = () => ({
            top: 140,
            height: 60
        });

        let accepted = slotTarget.accept({
            session,
            data: {
                domEvent: {
                    clientY: 120
                }
            }
        });
        let dropped = slotTarget.drop({
            session,
            data: {
                domEvent: {
                    clientY: 120
                }
            }
        });

        expect(accepted).toEqual({
            accepted: true,
            effect: DND_EFFECTS.MOVE,
            meta: {
                feedback: {
                    bodyTarget: "palettes:palettes-1:slots",
                    targets: [
                        {
                            selector: '[data-ym-dnd-preview="true"].cmln-dnd-slot-reorder-preview',
                            state: "accept",
                            over: true,
                            variant: "palette-reorder-target"
                        }
                    ]
                },
                preview: {
                    mode: "inline-source-clone",
                    targetSelector: '[id="slot-c"]',
                    insert: "before-target",
                    className: "cmln-dnd-inline-preview cmln-dnd-slot-preview cmln-dnd-slot-reorder-preview",
                    anchorClosestRole: "slot-root",
                    hideSourceInFlow: true
                }
            }
        });
        expect(dropped).toEqual({
            accepted: true,
            moved: true,
            result: {
                sourceSlotId: "slot-a",
                targetSlotId: "slot-c",
                position: "before"
            }
        });
        expect(palettes.getSlots().map((slot) => slot.getId())).toEqual([
            "slot-b",
            "slot-a",
            "slot-c"
        ]);
    });

    it("builds vertical end preview that appends inside the slots container", () => {
        let palettes = {
            getId() {
                return "palettes-1";
            }
        };
        let program = new PalettesDnDProgram();

        expect(program.createSlotReorderDecisionMeta(palettes, {
            targetId: "palettes:palettes-1:slots",
            position: "end"
        })).toEqual({
            feedback: {
                bodyTarget: "palettes:palettes-1:slots",
                targets: [
                    {
                        selector: '[data-ym-dnd-preview="true"].cmln-dnd-slot-reorder-preview',
                        state: "accept",
                        over: true,
                        variant: "palette-end-target"
                    }
                ]
            },
            preview: {
                mode: "inline-source-clone",
                targetId: "palettes:palettes-1:slots",
                insert: "append-to-target",
                className: "cmln-dnd-inline-preview cmln-dnd-slot-preview cmln-dnd-slot-reorder-preview",
                hideSourceInFlow: true,
                scrollIntoView: "end",
                scrollAxis: "vertical"
            }
        });
    });

});
