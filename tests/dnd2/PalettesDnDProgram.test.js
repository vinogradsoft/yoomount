import {describe, expect, it} from "vitest";
import PalettesDnDProgram from "../../src/dnd2/PalettesDnDProgram.js";

describe("PalettesDnDProgram", () => {

    it("allows reorder only inside the owning palettes and rejects noop placement", () => {
        let owner = {
            getSlots() {
                return [{id: "slot-a"}, {id: "slot-b"}, {id: "slot-c"}];
            },
            getSlotIndexById(id) {
                return ["slot-a", "slot-b", "slot-c"].indexOf(id);
            }
        };
        let program = new PalettesDnDProgram(owner);
        let slot = {
            getId() {
                return "slot-a";
            }
        };

        expect(program.dropCondition(slot, owner, 0, null, owner, 1, null)).toBe(true);
        expect(program.dropCondition(slot, owner, 0, null, owner, 0, null)).toBe(false);
        expect(program.dropCondition(slot, {}, 0, null, owner, 1, null)).toBe(false);
        expect(program.dropCondition(slot, owner, 0, null, {}, 1, null)).toBe(false);
    });

    it("routes drop through the owner moveSlotToIndex API", () => {
        let calls = [];
        let owner = {
            moveSlotToIndex(slotId, index) {
                calls.push({slotId, index});
                return true;
            }
        };
        let program = new PalettesDnDProgram(owner);
        let slot = {
            getId() {
                return "slot-b";
            }
        };

        expect(program.drop(slot, owner, 1, null, owner, 0, null)).toBe(true);
        expect(calls).toEqual([{
            slotId: "slot-b",
            index: 0
        }]);
    });

});
