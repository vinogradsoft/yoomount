import {describe, expect, it} from "vitest";
import DnDProgram from "../../src/dnd2/DnDProgram.js";
import DnDZone from "../../src/dnd2/DnDZone.js";

describe("DnDZone", () => {

    it("normalizes threshold, direction and acceptable values", () => {
        let zone = new DnDZone("tools", {
            acceptable: ["tool", "", null, "slot"],
            direction: "horizontal",
            threshold: 2
        });

        expect(zone.getAcceptable()).toEqual(["tool", "slot"]);
        expect(zone.getDirection()).toBe("horizontal");
        expect(zone.getThreshold()).toBe(1);
    });

    it("falls back to program defaults when zone-level values are missing", () => {
        class Program extends DnDProgram {
            getAcceptable() {
                return ["tab"];
            }

            getDirection() {
                return "horizontal";
            }

            getThreshold() {
                return 0.3;
            }
        }

        let zone = new DnDZone("tabs");
        let program = new Program();

        expect(zone.getAcceptable(program)).toEqual(["tab"]);
        expect(zone.getDirection(program)).toBe("horizontal");
        expect(zone.getThreshold(program)).toBe(0.3);
    });

});
