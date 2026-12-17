// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Slider from "../../src/components/Slider.js";
import {
    SLIDER_SET_STATE,
    SLIDER_SET_VALUE
} from "../../src/components/SliderIntentNames.js";

function createComponentTestEnvironment(config) {
    return {
        getDefinition() {
            return config;
        }
    };
}

function getInput(slider) {
    return slider.getHtml().get().querySelector('[data-ym-role="slider-input"]');
}

describe("Slider", () => {

    it.each([
        [{min: 0, max: 10, step: 3, value: 8}, 9],
        [{min: 0, max: 10, step: 3, value: 10}, 9],
        [{min: -5, max: 5, step: 3, value: -3.5}, -2],
        [{min: 0.1, max: 0.7, step: 0.2, value: 0.39}, 0.3],
        [{min: 0, max: 0.3, step: 0.1, value: 1}, 0.3],
        [{min: 0, max: 1, step: 0.1, value: 0.35}, 0.4],
        [{min: 1, max: 2, step: 3, value: 2}, 1],
        [{min: 2, max: 2, step: 1, value: 9}, 2],
        [{min: 0, max: 1e-6, step: 1e-7, value: 2.8e-7}, 3e-7]
    ])("aligns model, caption and native input to valid steps: %j", (state, expected) => {
        let slider = new Slider(state);
        let root = slider.getHtml().get();
        expect(slider.getValue()).toBe(expected);
        expect(Number(getInput(slider).value)).toBe(expected);
        expect(getInput(slider).getAttribute("aria-valuenow")).toBe(String(expected));
        expect(root.querySelector('[data-ym-role="slider-value"]').textContent).toBe(String(expected));
    });

    it("re-aligns on range changes and avoids change events for values on the same step", () => {
        let slider = new Slider({min: 0, max: 10, step: 1, value: 8});
        expect(slider.setRange({min: 0, max: 10, step: 3})).toBe(true);
        expect(slider.getValue()).toBe(9);
        expect(slider.setValue(8)).toBe(false);
        expect(slider.setValue(7)).toBe(true);
        expect(slider.getValue()).toBe(6);
        expect(getInput(slider).value).toBe("6");
    });

    it("keeps bounded value state in the model and renders native range input", () => {
        let slider = new Slider({
            min: 10,
            max: 20,
            step: 2,
            value: 16,
            label: "Opacity"
        });
        let root = slider.getHtml().get();
        let input = getInput(slider);

        expect(slider.getValueDescriptor()).toEqual({
            min: 10,
            max: 20,
            step: 2,
            value: 16,
            label: "Opacity",
            disabled: false
        });
        expect(input).toBeInstanceOf(HTMLInputElement);
        expect(input.type).toBe("range");
        expect(input.min).toBe("10");
        expect(input.max).toBe("20");
        expect(input.step).toBe("2");
        expect(input.value).toBe("16");
        expect(root.querySelector('[data-ym-role="slider-label"]').textContent).toBe("Opacity");
        expect(root.querySelector('[data-ym-role="slider-value"]').textContent).toBe("16");
        expect(slider.getChildComponents()).toEqual([]);
    });

    it("clamps values through root api", () => {
        let slider = new Slider({
            min: 10,
            max: 20,
            value: 15
        });

        expect(slider.setValue(24)).toBe(true);
        expect(slider.getValue()).toBe(20);
        expect(slider.setRange({
            min: 0,
            max: 12,
            step: 0
        })).toBe(true);
        expect(slider.getStep()).toBe(1);
        expect(slider.getValue()).toBe(12);
        expect(slider.requestSetValue("bad")).toBe(false);
    });

    it("delegates UI input through request api", () => {
        let slider = new Slider({
            value: 20
        });
        let requestSetValue = vi.spyOn(slider, "requestSetValue").mockReturnValue(true);
        let input = getInput(slider);

        slider.getUI().installDomListeners(slider);
        input.value = "64";
        input.dispatchEvent(new Event("input", {
            bubbles: true
        }));
        slider.getUI().uninstallDomListeners(slider);

        expect(requestSetValue).toHaveBeenCalledWith(64);
    });

    it("requests semantic set value command when a sender is available", () => {
        let slider = new Slider({
            value: 20
        });
        let sender = {
            sendMessage: vi.fn()
        };

        slider.setRuntimeContract({
            pluginId: "Slider",
            instanceId: "opacitySlider",
            room: "workspace.controls"
        });
        slider.setSender(sender);

        expect(slider.requestSetValue(44)).toBe(true);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: SLIDER_SET_VALUE,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "Slider",
                        instanceId: "opacitySlider"
                    },
                    value: 44
                },
                family: "command",
                room: "workspace.controls",
                semantic: "semantic",
                transient: false
            }
        });
        expect(slider.getValue()).toBe(20);
    });

    it("requests semantic state command for range, label and disabled changes", () => {
        let slider = new Slider({
            value: 20
        });
        let sender = {
            sendMessage: vi.fn()
        };

        slider.setRuntimeContract({
            pluginId: "Slider",
            instanceId: "opacitySlider",
            room: "workspace.controls"
        });
        slider.setSender(sender);

        expect(slider.requestSetState({
            min: 0,
            max: 1,
            step: 0.1,
            value: 0.5,
            label: "Opacity",
            disabled: true
        })).toBe(true);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: SLIDER_SET_STATE,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "Slider",
                        instanceId: "opacitySlider"
                    },
                    min: 0,
                    max: 1,
                    step: 0.1,
                    value: 0.5,
                    label: "Opacity",
                    disabled: true
                },
                family: "command",
                room: "workspace.controls",
                semantic: "semantic",
                transient: false
            }
        });
        expect(slider.getValueDescriptor()).toMatchObject({
            value: 20,
            label: "",
            disabled: false
        });
    });

    it("falls back to local root api for state requests without a sender", () => {
        let slider = new Slider({
            value: 20
        });

        expect(slider.requestSetRange({
            min: 10,
            max: 50,
            step: 5
        })).toBe(true);
        expect(slider.requestSetLabel("Scale")).toBe(true);
        expect(slider.requestSetDisabled(true)).toBe(true);
        expect(slider.getValueDescriptor()).toEqual({
            min: 10,
            max: 50,
            step: 5,
            value: 20,
            label: "Scale",
            disabled: true
        });
    });

    it("roundtrips state through runtime config", () => {
        let slider = new Slider({
            state: {
                min: 1,
                max: 9,
                step: 0.5,
                value: 4.5,
                label: "Scale",
                disabled: true
            }
        });

        let config = slider.toConfig();
        expect(config).toEqual({
            component: "Slider",
            role: null,
            state: {
                min: 1,
                max: 9,
                step: 0.5,
                value: 4.5,
                label: "Scale",
                disabled: true
            }
        });

        let restored = new Slider();
        restored.buildFromEnvironment(createComponentTestEnvironment(config));

        expect(restored.getValueDescriptor()).toEqual({
            min: 1,
            max: 9,
            step: 0.5,
            value: 4.5,
            label: "Scale",
            disabled: true
        });
    });
});
