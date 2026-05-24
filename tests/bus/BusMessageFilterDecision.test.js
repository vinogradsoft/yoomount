import {describe, expect, it} from "vitest";
import {
    createBusMessageFilterDecision,
    passesBusMessageFilters
} from "../../src/bus/BusMessageFilterDecision.js";

describe("BusMessageFilterDecision", () => {

    it("explains positive filter matches and room branch matching", () => {
        let classification = {
            normalizedName: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document.selection"
        };

        expect(createBusMessageFilterDecision(classification, {
            allowlist: new Set(["DOCUMENT_SAVE"]),
            allowFamilies: new Set(["command"]),
            allowRooms: new Set(["workspace.document"]),
            requirePositiveMatch: true
        })).toEqual({
            ok: true,
            reason: null,
            positiveMatches: {
                name: true,
                family: true,
                room: true
            },
            roomMatches: {
                allow: "workspace.document",
                exclude: null
            }
        });
    });

    it("reports the first blocking filter reason without applying later filters", () => {
        let classification = {
            normalizedName: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document"
        };

        expect(createBusMessageFilterDecision(classification, {
            allowlist: new Set(["OTHER_COMMAND"]),
            excludeFamilies: new Set(["command"]),
            requirePositiveMatch: true
        })).toEqual({
            ok: false,
            reason: "name-not-allowed",
            positiveMatches: {
                name: false,
                family: false,
                room: false
            }
        });
        expect(passesBusMessageFilters(classification, {
            excludeFamilies: new Set(["command"])
        })).toBe(false);
    });

    it("reports the matched excluded room branch", () => {
        expect(createBusMessageFilterDecision({
            normalizedName: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document.selection"
        }, {
            allowRooms: new Set(["workspace"]),
            excludeRooms: new Set(["workspace.document"])
        })).toEqual({
            ok: false,
            reason: "room-excluded",
            positiveMatches: {
                name: false,
                family: false,
                room: true
            },
            roomMatches: {
                allow: "workspace",
                exclude: "workspace.document"
            }
        });
    });

    it("supports exact and wildcard room rules", () => {
        let classification = {
            normalizedName: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document.selection.detail"
        };

        expect(createBusMessageFilterDecision(classification, {
            allowRooms: new Set(["=workspace.document"]),
            requirePositiveMatch: true
        })).toEqual({
            ok: false,
            reason: "room-not-allowed",
            positiveMatches: {
                name: false,
                family: false,
                room: false
            },
            roomMatches: {
                allow: null,
                exclude: null
            }
        });

        expect(createBusMessageFilterDecision(classification, {
            allowRooms: new Set(["workspace.document/**"]),
            excludeRooms: new Set(["workspace.document/*"]),
            requirePositiveMatch: true
        })).toEqual({
            ok: true,
            reason: null,
            positiveMatches: {
                name: false,
                family: false,
                room: true
            },
            roomMatches: {
                allow: "workspace.document/**",
                exclude: null
            }
        });
    });

    it("reports missing positive match when replay requires an allow rule", () => {
        expect(createBusMessageFilterDecision({
            normalizedName: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document"
        }, {
            requirePositiveMatch: true
        })).toEqual({
            ok: false,
            reason: "missing-positive-filter-match",
            positiveMatches: {
                name: false,
                family: false,
                room: false
            }
        });
    });

});
