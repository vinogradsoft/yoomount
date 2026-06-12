// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Slider from "../../../src/components/Slider.js";
import {
    SLIDER_INTENT_FAMILY,
    SLIDER_SET_VALUE,
    resolveSliderIntentDescriptor
} from "../../../src/components/SliderIntentNames.js";
import SliderTransportAdapter from "../../../src/components/transport/SliderTransportAdapter.js";

describe("SliderTransportAdapter", () => {

    it("declares slider value update as a semantic command", () => {
        expect(resolveSliderIntentDescriptor(SLIDER_SET_VALUE)).toEqual({
            family: SLIDER_INTENT_FAMILY,
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });

        let adapter = new SliderTransportAdapter(new Slider());
        expect(adapter.getTransportMessageDescriptors().accept[SLIDER_SET_VALUE]).toMatchObject({
            family: "command",
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });
    });

    it("sets value through the root api and rejects non-canonical payload locations", () => {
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

        expect(handlers[SLIDER_SET_VALUE]({
            payload: {
                value: 70
            }
        })).toBe(false);
        expect(handlers[SLIDER_SET_VALUE]({
            value: 70
        })).toBe(false);
        expect(slider.getValue()).toBe(55);
    });
});
