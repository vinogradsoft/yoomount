import {describe, expect, it} from "vitest";
import {
    createSparseStateConfig,
    hasStateProperty,
    normalizeComponentBoolean,
    normalizeComponentNumber,
    normalizeComponentPositiveNumber,
    normalizeComponentRange,
    normalizeComponentRangeValue,
    normalizeComponentString,
    pickComponentStatePatch,
    resolveComponentStateConfig
} from "../../src/components/ComponentValueSupport.js";

describe("ComponentValueSupport", () => {

    it("resolves direct and nested component state configs", () => {
        let direct = {
            value: 10
        };
        let nested = {
            state: {
                value: 20
            }
        };

        expect(resolveComponentStateConfig(direct)).toBe(direct);
        expect(resolveComponentStateConfig(nested)).toBe(nested.state);
        expect(resolveComponentStateConfig(null)).toBeNull();
        expect(resolveComponentStateConfig("value")).toBeNull();
    });

    it("detects explicit state properties without truthy checks", () => {
        let state = {
            value: 0,
            label: "",
            enabled: false
        };

        expect(hasStateProperty(state, "value")).toBe(true);
        expect(hasStateProperty(state, "label")).toBe(true);
        expect(hasStateProperty(state, "enabled")).toBe(true);
        expect(hasStateProperty(state, "missing")).toBe(false);
    });

    it("picks explicit state patch fields without truthy checks", () => {
        expect(pickComponentStatePatch({
            min: 0,
            value: 0,
            label: "",
            disabled: false,
            ignored: "x"
        }, ["min", "value", "label", "disabled"])).toEqual({
            min: 0,
            value: 0,
            label: "",
            disabled: false
        });

        expect(pickComponentStatePatch({
            ignored: "x"
        }, ["value"])).toBeNull();
        expect(pickComponentStatePatch(null, ["value"])).toBeNull();
        expect(pickComponentStatePatch([], ["value"])).toBeNull();
        expect(pickComponentStatePatch({
            value: 1
        }, null)).toBeNull();
    });

    it("normalizes primitive value inputs", () => {
        expect(normalizeComponentNumber("42", 0)).toBe(42);
        expect(normalizeComponentNumber("bad", 7)).toBe(7);
        expect(normalizeComponentPositiveNumber(3, 1)).toBe(3);
        expect(normalizeComponentPositiveNumber(0, 1)).toBe(1);
        expect(normalizeComponentString("Label", "")).toBe("Label");
        expect(normalizeComponentString(15, "fallback")).toBe("fallback");
        expect(normalizeComponentBoolean(true)).toBe(true);
        expect(normalizeComponentBoolean("true", true)).toBe(true);
        expect(normalizeComponentBoolean("true", false)).toBe(false);
    });

    it("normalizes ranged numeric values", () => {
        expect(normalizeComponentRange({
            min: "10",
            max: "3",
            step: 0
        }, {
            min: 0,
            max: 100,
            step: 5
        })).toEqual({
            min: 10,
            max: 10,
            step: 5
        });

        expect(normalizeComponentRangeValue(150, {
            min: 10,
            max: 100
        })).toBe(100);
        expect(normalizeComponentRangeValue(-1, {
            min: 10,
            max: 100
        })).toBe(10);
        expect(normalizeComponentRangeValue("bad", {
            min: 10,
            max: 100
        }, {
            value: 35
        })).toBe(35);
    });

    it("creates sparse state config from getter descriptors", () => {
        let source = {
            getMin() {
                return 0;
            },
            getMax() {
                return 250;
            },
            getValue() {
                return 0;
            },
            getLabel() {
                return "";
            }
        };

        expect(createSparseStateConfig(source, [{
            name: "min",
            defaultValue: 0,
            get: (item) => item.getMin()
        }, {
            name: "max",
            defaultValue: 100,
            get: (item) => item.getMax()
        }, {
            name: "value",
            defaultValue: 0,
            get: (item) => item.getValue(),
            include: (value, item) => value !== 0 || item.getMax() !== 100
        }, {
            name: "label",
            defaultValue: "",
            get: (item) => item.getLabel()
        }])).toEqual({
            max: 250,
            value: 0
        });

        expect(createSparseStateConfig(null, [])).toBeNull();
        expect(createSparseStateConfig({value: 0}, [{
            name: "value",
            defaultValue: 0
        }])).toBeNull();
    });
});
