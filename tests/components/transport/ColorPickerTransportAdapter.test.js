// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import ColorPicker from "../../../src/components/ColorPicker.js";
import {
    COLOR_PICKER_INTENT_FAMILY,
    COLOR_PICKER_SET_STATE,
    COLOR_PICKER_SET_VALUE,
    resolveColorPickerIntentDescriptor
} from "../../../src/components/ColorPickerIntentNames.js";
import ColorPickerTransportAdapter from "../../../src/components/transport/ColorPickerTransportAdapter.js";

describe("ColorPickerTransportAdapter", () => {

    it("declares color picker value update as a semantic command", () => {
        [
            COLOR_PICKER_SET_STATE,
            COLOR_PICKER_SET_VALUE
        ].forEach((name) => {
            expect(resolveColorPickerIntentDescriptor(name)).toEqual({
                family: COLOR_PICKER_INTENT_FAMILY,
                semantic: "semantic",
                transient: false,
                recordable: true,
                replayable: true
            });
        });

        let adapter = new ColorPickerTransportAdapter(new ColorPicker());
        [
            COLOR_PICKER_SET_STATE,
            COLOR_PICKER_SET_VALUE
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

    it("sets value and state through root api and rejects non-canonical payload locations", () => {
        let colorPicker = new ColorPicker({
            value: "#112233"
        });
        let adapter = new ColorPickerTransportAdapter(colorPicker);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[COLOR_PICKER_SET_VALUE]({
            meta: {
                value: "#445566"
            }
        })).toBe(true);
        expect(colorPicker.getValue()).toBe("#445566");

        expect(handlers[COLOR_PICKER_SET_STATE]({
            meta: {
                target: {
                    pluginId: "ColorPicker",
                    instanceId: "accentColor"
                },
                value: "#778899",
                alpha: 0.25,
                label: "Accent",
                disabled: true,
                ignored: "nope"
            }
        })).toBe(true);
        expect(colorPicker.getValueDescriptor()).toEqual({
            value: "#778899",
            alpha: 0.25,
            label: "Accent",
            disabled: true
        });

        expect(handlers[COLOR_PICKER_SET_VALUE]({
            payload: {
                value: "#000000"
            }
        })).toBe(false);
        expect(handlers[COLOR_PICKER_SET_VALUE]({
            value: "#000000"
        })).toBe(false);
        expect(handlers[COLOR_PICKER_SET_STATE]({
            payload: {
                value: "#000000"
            }
        })).toBe(false);
        expect(handlers[COLOR_PICKER_SET_STATE]({
            value: "#000000"
        })).toBe(false);
        expect(handlers[COLOR_PICKER_SET_VALUE]({
            meta: {
                value: "bad"
            }
        })).toBe(false);
        expect(colorPicker.getValue()).toBe("#778899");
    });
});
