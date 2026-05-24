import {describe, expect, it} from "vitest";
import {
    matchRoomRule,
    matchesRoomPath,
    normalizeRoomMatchRule,
    ROOM_MATCH_SCOPES
} from "../../src/bus/RoomPath.js";

describe("RoomPath", () => {

    it("keeps plain room rules as branch matches", () => {
        expect(matchesRoomPath("workspace.document.selection", "workspace.document")).toBe(true);
        expect(matchesRoomPath("workspace.document", "workspace.document")).toBe(true);
        expect(matchesRoomPath("workspace.other", "workspace.document")).toBe(false);
    });

    it("supports explicit exact room rules", () => {
        expect(normalizeRoomMatchRule("=workspace.document")).toEqual({
            raw: "=workspace.document",
            room: "workspace.document",
            scope: ROOM_MATCH_SCOPES.EXACT
        });
        expect(normalizeRoomMatchRule("exact:workspace.document")).toEqual({
            raw: "exact:workspace.document",
            room: "workspace.document",
            scope: ROOM_MATCH_SCOPES.EXACT
        });
        expect(matchesRoomPath("workspace.document", "=workspace.document")).toBe(true);
        expect(matchesRoomPath("workspace.document.selection", "=workspace.document")).toBe(false);
    });

    it("supports explicit deep branch and direct child rules", () => {
        expect(matchesRoomPath("workspace.document", "workspace/**")).toBe(true);
        expect(matchesRoomPath("workspace.document.selection", "workspace/**")).toBe(true);
        expect(matchesRoomPath("workspace.document", "workspace/*")).toBe(true);
        expect(matchesRoomPath("workspace.document.selection", "workspace/*")).toBe(false);
        expect(matchesRoomPath("workspace.document", "branch:workspace")).toBe(true);
    });

    it("matches unscoped rooms only through unscoped rules", () => {
        expect(matchesRoomPath(null, null)).toBe(true);
        expect(matchesRoomPath("workspace", null)).toBe(false);
        expect(matchRoomRule(null, "workspace")).toEqual({
            ok: false,
            room: null,
            rule: "workspace",
            ruleRoom: "workspace",
            scope: ROOM_MATCH_SCOPES.BRANCH
        });
    });

});
