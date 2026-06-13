// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import ColorPicker from "../../src/components/ColorPicker.js";
import {
    COLOR_PICKER_SET_STATE,
    COLOR_PICKER_SET_VALUE
} from "../../src/components/ColorPickerIntentNames.js";
import {
    isColorPickerAlpha,
    isColorPickerValue,
    normalizeColorPickerAlpha,
    normalizeColorPickerValue
} from "../../src/components/ColorPickerModel.js";

function createComponentTestEnvironment(config) {
    return {
        getDefinition() {
            return config;
        }
    };
}

function getInput(colorPicker) {
    return colorPicker.getHtml().get().querySelector('[data-ym-role="color-picker-input"]');
}

function getAlphaInput(colorPicker) {
    return colorPicker.getHtml().get().querySelector('[data-ym-role="color-picker-alpha-input"]');
}

describe("ColorPicker", () => {

    it("keeps color state in the model and renders native color input", () => {
        let colorPicker = new ColorPicker({
            value: "#3a7",
            alpha: 0.5,
            label: "Accent"
        });
        let root = colorPicker.getHtml().get();
        let input = getInput(colorPicker);
        let alphaInput = getAlphaInput(colorPicker);

        expect(colorPicker.getValueDescriptor()).toEqual({
            value: "#33aa77",
            alpha: 0.5,
            label: "Accent",
            disabled: false
        });
        expect(input).toBeInstanceOf(HTMLInputElement);
        expect(input.type).toBe("color");
        expect(input.value).toBe("#33aa77");
        expect(alphaInput).toBeInstanceOf(HTMLInputElement);
        expect(alphaInput.type).toBe("range");
        expect(alphaInput.min).toBe("0");
        expect(alphaInput.max).toBe("100");
        expect(alphaInput.value).toBe("50");
        expect(root.querySelector('[data-ym-role="color-picker-label"]').textContent).toBe("Accent");
        expect(root.querySelector('[data-ym-role="color-picker-value"]').textContent).toBe("#33aa77");
        expect(root.querySelector('[data-ym-role="color-picker-alpha-value"]').textContent).toBe("50%");
        expect(root.style.getPropertyValue("--studio-color-picker-value")).toBe("#33aa77");
        expect(root.style.getPropertyValue("--studio-color-picker-alpha")).toBe("0.5");
        expect(root.style.getPropertyValue("--studio-color-picker-rgba")).toBe("rgba(51, 170, 119, 0.5)");
        expect(colorPicker.getChildComponents()).toEqual([]);
    });

    it("normalizes hex colors and alpha values and rejects invalid root values", () => {
        let colorPicker = new ColorPicker({
            value: "#112233"
        });

        expect(isColorPickerValue("#abc")).toBe(true);
        expect(isColorPickerValue("red")).toBe(false);
        expect(isColorPickerAlpha(0.25)).toBe(true);
        expect(isColorPickerAlpha("0.25")).toBe(true);
        expect(isColorPickerAlpha(2)).toBe(false);
        expect(isColorPickerAlpha("")).toBe(false);
        expect(normalizeColorPickerValue("#ABC")).toBe("#aabbcc");
        expect(normalizeColorPickerAlpha("0.25")).toBe(0.25);
        expect(colorPicker.setValue("#f80")).toBe(true);
        expect(colorPicker.getValue()).toBe("#ff8800");
        expect(colorPicker.setAlpha(0.25)).toBe(true);
        expect(colorPicker.getAlpha()).toBe(0.25);
        expect(colorPicker.setAlpha(2)).toBe(false);
        expect(colorPicker.getAlpha()).toBe(0.25);
        expect(colorPicker.setValue("bad")).toBe(false);
        expect(colorPicker.getValue()).toBe("#ff8800");
        expect(colorPicker.requestSetValue("bad")).toBe(false);
        expect(colorPicker.requestSetAlpha(-1)).toBe(false);
    });

    it("delegates UI input through request api", () => {
        let colorPicker = new ColorPicker({
            value: "#112233"
        });
        let requestSetValue = vi.spyOn(colorPicker, "requestSetValue").mockReturnValue(true);
        let input = getInput(colorPicker);

        colorPicker.getUI().installDomListeners(colorPicker);
        input.value = "#445566";
        input.dispatchEvent(new Event("input", {
            bubbles: true
        }));
        colorPicker.getUI().uninstallDomListeners(colorPicker);

        expect(requestSetValue).toHaveBeenCalledWith("#445566");
    });

    it("delegates UI alpha input through request api", () => {
        let colorPicker = new ColorPicker({
            value: "#112233",
            alpha: 0.25
        });
        let requestSetAlpha = vi.spyOn(colorPicker, "requestSetAlpha").mockReturnValue(true);
        let alphaInput = getAlphaInput(colorPicker);

        colorPicker.getUI().installDomListeners(colorPicker);
        alphaInput.value = "75";
        alphaInput.dispatchEvent(new Event("input", {
            bubbles: true
        }));
        colorPicker.getUI().uninstallDomListeners(colorPicker);

        expect(requestSetAlpha).toHaveBeenCalledWith(0.75);
    });

    it("requests semantic set value command when a sender is available", () => {
        let colorPicker = new ColorPicker({
            value: "#112233"
        });
        let sender = {
            sendMessage: vi.fn()
        };

        colorPicker.setRuntimeContract({
            pluginId: "ColorPicker",
            instanceId: "accentColor",
            room: "workspace.controls"
        });
        colorPicker.setSender(sender);

        expect(colorPicker.requestSetValue("#445566")).toBe(true);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: COLOR_PICKER_SET_VALUE,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "ColorPicker",
                        instanceId: "accentColor"
                    },
                    value: "#445566"
                },
                family: "command",
                room: "workspace.controls",
                semantic: "semantic",
                transient: false
            }
        });
        expect(colorPicker.getValue()).toBe("#112233");
    });

    it("requests semantic state command for value, label and disabled changes", () => {
        let colorPicker = new ColorPicker({
            value: "#112233"
        });
        let sender = {
            sendMessage: vi.fn()
        };

        colorPicker.setRuntimeContract({
            pluginId: "ColorPicker",
            instanceId: "accentColor",
            room: "workspace.controls"
        });
        colorPicker.setSender(sender);

        expect(colorPicker.requestSetState({
            value: "#778899",
            alpha: 0.25,
            label: "Accent",
            disabled: true
        })).toBe(true);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: COLOR_PICKER_SET_STATE,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "ColorPicker",
                        instanceId: "accentColor"
                    },
                    value: "#778899",
                    alpha: 0.25,
                    label: "Accent",
                    disabled: true
                },
                family: "command",
                room: "workspace.controls",
                semantic: "semantic",
                transient: false
            }
        });
        expect(colorPicker.getValueDescriptor()).toEqual({
            value: "#112233",
            alpha: 1,
            label: "",
            disabled: false
        });
    });

    it("falls back to local root api for state requests without a sender", () => {
        let colorPicker = new ColorPicker({
            value: "#112233"
        });

        expect(colorPicker.requestSetLabel("Fill")).toBe(true);
        expect(colorPicker.requestSetDisabled(true)).toBe(true);
        expect(colorPicker.requestSetValue("#abcdef")).toBe(true);
        expect(colorPicker.requestSetAlpha(0.75)).toBe(true);
        expect(colorPicker.getValueDescriptor()).toEqual({
            value: "#abcdef",
            alpha: 0.75,
            label: "Fill",
            disabled: true
        });
    });

    it("roundtrips state through runtime config", () => {
        let colorPicker = new ColorPicker({
            state: {
                value: "#abcdef",
                alpha: 0.75,
                label: "Fill",
                disabled: true
            }
        });

        let config = colorPicker.toConfig();
        expect(config).toEqual({
            component: "ColorPicker",
            role: null,
            state: {
                value: "#abcdef",
                alpha: 0.75,
                label: "Fill",
                disabled: true
            }
        });

        let restored = new ColorPicker();
        restored.buildFromEnvironment(createComponentTestEnvironment(config));

        expect(restored.getValueDescriptor()).toEqual({
            value: "#abcdef",
            alpha: 0.75,
            label: "Fill",
            disabled: true
        });
    });
});
