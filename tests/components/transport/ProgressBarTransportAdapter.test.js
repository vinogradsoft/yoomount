// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import ProgressBar from "../../../src/components/ProgressBar.js";
import {
    PROGRESS_BAR_INTENT_FAMILY,
    PROGRESS_BAR_SET_INDETERMINATE,
    PROGRESS_BAR_SET_STATE,
    PROGRESS_BAR_SET_VALUE,
    resolveProgressBarIntentDescriptor
} from "../../../src/components/ProgressBarIntentNames.js";
import ProgressBarTransportAdapter from "../../../src/components/transport/ProgressBarTransportAdapter.js";

describe("ProgressBarTransportAdapter", () => {

    it("declares progress operations as semantic commands", () => {
        [
            PROGRESS_BAR_SET_VALUE,
            PROGRESS_BAR_SET_INDETERMINATE,
            PROGRESS_BAR_SET_STATE
        ].forEach((name) => {
            expect(resolveProgressBarIntentDescriptor(name)).toEqual({
                family: PROGRESS_BAR_INTENT_FAMILY,
                semantic: "semantic",
                transient: false,
                recordable: true,
                replayable: true
            });
        });

        let adapter = new ProgressBarTransportAdapter(new ProgressBar());
        [
            PROGRESS_BAR_SET_VALUE,
            PROGRESS_BAR_SET_INDETERMINATE,
            PROGRESS_BAR_SET_STATE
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

    it("updates progress state through the root api and rejects non-canonical payload locations", () => {
        let progressBar = new ProgressBar({
            value: 10
        });
        let adapter = new ProgressBarTransportAdapter(progressBar);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[PROGRESS_BAR_SET_VALUE]({
            meta: {
                value: 75
            }
        })).toBe(true);
        expect(progressBar.getValue()).toBe(75);

        expect(handlers[PROGRESS_BAR_SET_INDETERMINATE]({
            meta: {
                indeterminate: true
            }
        })).toBe(true);
        expect(progressBar.isIndeterminate()).toBe(true);

        expect(handlers[PROGRESS_BAR_SET_STATE]({
            meta: {
                target: {
                    pluginId: "ProgressBar",
                    instanceId: "buildProgress"
                },
                min: 10,
                max: 110,
                value: 60,
                label: "Indexing",
                indeterminate: false,
                ignored: "nope"
            }
        })).toBe(true);
        expect(progressBar.getValueDescriptor()).toEqual({
            min: 10,
            max: 110,
            value: 60,
            ratio: 0.5,
            label: "Indexing",
            indeterminate: false
        });

        expect(handlers[PROGRESS_BAR_SET_VALUE]({
            payload: {
                value: 20
            }
        })).toBe(false);
        expect(handlers[PROGRESS_BAR_SET_INDETERMINATE]({
            indeterminate: false
        })).toBe(false);
        expect(handlers[PROGRESS_BAR_SET_STATE]({
            payload: {
                value: 20
            }
        })).toBe(false);
        expect(handlers[PROGRESS_BAR_SET_STATE]({
            value: 20
        })).toBe(false);
        expect(progressBar.getValue()).toBe(60);
        expect(progressBar.isIndeterminate()).toBe(false);
    });
});
