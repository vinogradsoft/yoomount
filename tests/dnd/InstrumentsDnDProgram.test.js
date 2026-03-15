// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Instruments from "../../src/components/Instruments.js";
import InstrumentsDnDProgram from "../../src/dnd/InstrumentsDnDProgram.js";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "../../src/dnd/DnDConstants.js";

function createInstrument(id, name) {
    return {
        id,
        name
    };
}

describe("InstrumentsDnDProgram", () => {

    it("exposes one stable list zone for resolved vertical reorder", () => {
        let instruments = new Instruments();
        instruments.setId("instruments-1");
        instruments.addItem(createInstrument("tool-a", "Alpha"));
        instruments.addItem(createInstrument("tool-b", "Beta"));

        let program = new InstrumentsDnDProgram();
        let surfaces = program.getSurfaces(instruments);

        expect(surfaces.map((surface) => surface.getRole())).toEqual(["instrument-tools"]);
        expect(surfaces.map((surface) => surface.getGroupId())).toEqual(["instruments:instruments-1"]);
    });

    it("accepts and drops tool reorder through the instruments owner", () => {
        document.body.innerHTML = [
            '<div id="instruments-1">',
            '  <div data-ym-role="panel-slots">',
            '    <div id="tool-a"></div>',
            '    <div id="tool-b"></div>',
            '    <div id="tool-c"></div>',
            '  </div>',
            '</div>'
        ].join("");

        let instruments = new Instruments();
        instruments.setId("instruments-1");
        instruments.addItem(createInstrument("tool-a", "Alpha"));
        instruments.addItem(createInstrument("tool-b", "Beta"));
        instruments.addItem(createInstrument("tool-c", "Gamma"));

        let program = new InstrumentsDnDProgram();
        let surfaces = program.getSurfaces(instruments);
        let target = surfaces[0].toTargetSpec();
        let session = {
            id: "instrument-session-1",
            payload: {
                type: DND_CONTENT_TYPES.INSTRUMENT_TOOL,
                data: {
                    toolId: "tool-a",
                    command: "Alpha",
                    label: "Alpha"
                }
            }
        };

        document.getElementById("tool-a").getBoundingClientRect = () => ({
            top: 0,
            height: 60
        });
        document.getElementById("tool-b").getBoundingClientRect = () => ({
            top: 70,
            height: 60
        });
        document.getElementById("tool-c").getBoundingClientRect = () => ({
            top: 140,
            height: 60
        });

        let accepted = target.accept({
            session,
            data: {
                domEvent: {
                    clientY: 120
                }
            }
        });
        let dropped = target.drop({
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
                    bodyTarget: "instruments:instruments-1:tools",
                    targets: [
                        {
                            selector: '[data-ym-dnd-preview="true"].cmln-dnd-tool-reorder-preview',
                            state: "accept",
                            over: true,
                            variant: "instrument-reorder-target"
                        }
                    ]
                },
                preview: {
                    mode: "inline-source-clone",
                    targetSelector: '[id="tool-c"]',
                    insert: "before-target",
                    className: "cmln-dnd-inline-preview cmln-dnd-tool-preview cmln-dnd-tool-reorder-preview",
                    anchorClosestRole: "tool-root",
                    hideSourceInFlow: true
                }
            }
        });
        expect(dropped).toEqual({
            accepted: true,
            moved: true,
            result: {
                sourceToolId: "tool-a",
                targetToolId: "tool-c",
                position: "before"
            }
        });
        expect(instruments.getModel().items.map((item) => item.id)).toEqual([
            "tool-b",
            "tool-a",
            "tool-c"
        ]);
    });

    it("builds vertical end preview that appends inside the tools container", () => {
        let instruments = {
            getId() {
                return "instruments-1";
            }
        };
        let program = new InstrumentsDnDProgram();

        expect(program.createToolReorderDecisionMeta(instruments, {
            targetId: "instruments:instruments-1:tools",
            position: "end"
        })).toEqual({
            feedback: {
                bodyTarget: "instruments:instruments-1:tools",
                targets: [
                    {
                        selector: '[data-ym-dnd-preview="true"].cmln-dnd-tool-reorder-preview',
                        state: "accept",
                        over: true,
                        variant: "instrument-end-target"
                    }
                ]
            },
            preview: {
                mode: "inline-source-clone",
                targetId: "instruments:instruments-1:tools",
                insert: "append-to-target",
                className: "cmln-dnd-inline-preview cmln-dnd-tool-preview cmln-dnd-tool-reorder-preview",
                hideSourceInFlow: true,
                scrollIntoView: "end",
                scrollAxis: "vertical"
            }
        });
    });

});
