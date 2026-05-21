import {describe, expect, it} from "vitest";
import {
    BUS_RECORDABLE_FAMILY_PROFILES,
    createBusRecordableFamilyDecision,
    getBusRecordableProfileFamilies,
    getDefaultBusRecordableProfileForMode,
    listBusRecordableFamilyProfiles
} from "../../src/bus/BusRecordableFamilyPolicy.js";

describe("BusRecordableFamilyPolicy", () => {

    it("provides stable recorder-mode defaults", () => {
        expect(getDefaultBusRecordableProfileForMode("macro-record"))
            .toBe(BUS_RECORDABLE_FAMILY_PROFILES.SEMANTIC_COMMANDS);
        expect(getDefaultBusRecordableProfileForMode("trace-domain"))
            .toBe(BUS_RECORDABLE_FAMILY_PROFILES.DOMAIN_TRACE);
        expect(getDefaultBusRecordableProfileForMode("trace-all-bus"))
            .toBe(BUS_RECORDABLE_FAMILY_PROFILES.ALL);
        expect(listBusRecordableFamilyProfiles()).toContain(BUS_RECORDABLE_FAMILY_PROFILES.SEMANTIC_TRACE);
    });

    it("gates macro records by semantic command families before allow filters", () => {
        expect(createBusRecordableFamilyDecision({
            family: "command"
        }, {
            mode: "macro-record"
        })).toEqual({
            ok: true,
            reason: null,
            mode: "macro-record",
            profile: BUS_RECORDABLE_FAMILY_PROFILES.SEMANTIC_COMMANDS,
            family: "command",
            recordableFamilies: ["command", "request", "domain"],
            source: "profile"
        });

        expect(createBusRecordableFamilyDecision({
            family: "event"
        }, {
            mode: "macro-record"
        })).toEqual({
            ok: false,
            reason: "family-not-recordable",
            mode: "macro-record",
            profile: BUS_RECORDABLE_FAMILY_PROFILES.SEMANTIC_COMMANDS,
            family: "event",
            recordableFamilies: ["command", "request", "domain"],
            source: "profile"
        });
    });

    it("allows explicit families to override the mode profile", () => {
        expect(createBusRecordableFamilyDecision({
            family: "event"
        }, {
            mode: "macro-record",
            recordableFamilies: ["event"]
        })).toEqual({
            ok: true,
            reason: null,
            mode: "macro-record",
            profile: BUS_RECORDABLE_FAMILY_PROFILES.SEMANTIC_COMMANDS,
            family: "event",
            recordableFamilies: ["event"],
            source: "recordableFamilies"
        });
    });

    it("resolves profile family sets and rejects unknown profiles", () => {
        expect(getBusRecordableProfileFamilies(BUS_RECORDABLE_FAMILY_PROFILES.ALL)).toBeNull();
        expect(getBusRecordableProfileFamilies("missing-profile")).toBeUndefined();
        expect(createBusRecordableFamilyDecision({
            family: "command"
        }, {
            profile: "missing-profile"
        })).toMatchObject({
            ok: false,
            reason: "unsupported-recordable-profile",
            profile: "missing-profile"
        });
    });

});
