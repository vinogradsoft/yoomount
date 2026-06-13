// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Slider from "../../../src/components/Slider.js";
import {
    SLIDER_INTENT_FAMILY,
    SLIDER_SET_STATE,
    SLIDER_SET_VALUE,
    resolveSliderIntentDescriptor
} from "../../../src/components/SliderIntentNames.js";
import SliderTransportAdapter from "../../../src/components/transport/SliderTransportAdapter.js";

describe("SliderTransportAdapter", () => {

    it("declares slider value update as a semantic command", () => {
        [
            SLIDER_SET_STATE,
            SLIDER_SET_VALUE
        ].forEach((name) => {
            expect(resolveSliderIntentDescriptor(name)).toEqual({
                family: SLIDER_INTENT_FAMILY,
                semantic: "semantic",
                transient: false,
                recordable: true,
                replayable: true
            });
        });

        let adapter = new SliderTransportAdapter(new Slider());
        [
            SLIDER_SET_STATE,
            SLIDER_SET_VALUE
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

    it("sets value and state through the root api and rejects non-canonical payload locations", () => {
        let slider = new Slider({
            value: 10
        });
        let adapter = new SliderTransportAdapter(slider);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[SLIDER_SET_VALUE]({
            meta: {
                value: 55
            }
        })).toBe(true);
        expect(slider.getValue()).toBe(55);

        expect(handlers[SLIDER_SET_STATE]({
            meta: {
                target: {
                    pluginId: "Slider",
                    instanceId: "opacitySlider"
                },
                min: 5,
                max: 15,
                step: 2,
                value: 13,
                label: "Opacity",
                disabled: true,
                ignored: "nope"
            }
        })).toBe(true);
        expect(slider.getValueDescriptor()).toEqual({
            min: 5,
            max: 15,
            step: 2,
            value: 13,
            label: "Opacity",
            disabled: true
        });

        expect(handlers[SLIDER_SET_VALUE]({
            payload: {
                value: 70
            }
        })).toBe(false);
        expect(handlers[SLIDER_SET_VALUE]({
            value: 70
        })).toBe(false);
        expect(handlers[SLIDER_SET_STATE]({
            payload: {
                value: 70
            }
        })).toBe(false);
        expect(handlers[SLIDER_SET_STATE]({
            value: 70
        })).toBe(false);
        expect(slider.getValue()).toBe(13);
    });
});
