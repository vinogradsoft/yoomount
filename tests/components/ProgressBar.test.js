// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import ProgressBar from "../../src/components/ProgressBar.js";
import {
    PROGRESS_BAR_SET_INDETERMINATE,
    PROGRESS_BAR_SET_VALUE
} from "../../src/components/ProgressBarIntentNames.js";

function createComponentTestEnvironment(config) {
    return {
        getDefinition() {
            return config;
        }
    };
}

describe("ProgressBar", () => {

    it("keeps progress state in the model and renders a determinate progressbar", () => {
        let progressBar = new ProgressBar({
            min: 10,
            max: 110,
            value: 60,
            label: "Indexing"
        });
        let root = progressBar.getHtml().get();
        let label = root.querySelector('[data-ym-role="progress-bar-label"]');

        expect(progressBar.getValueDescriptor()).toEqual({
            min: 10,
            max: 110,
            value: 60,
            ratio: 0.5,
            label: "Indexing",
            indeterminate: false
        });
        expect(root.getAttribute("role")).toBe("progressbar");
        expect(root.getAttribute("aria-valuenow")).toBe("60");
        expect(root.style.getPropertyValue("--studio-progress-bar-ratio")).toBe("0.5");
        expect(label.textContent).toBe("Indexing");
        expect(progressBar.getChildComponents()).toEqual([]);
    });

    it("supports indeterminate state without exposing aria-valuenow", () => {
        let progressBar = new ProgressBar({
            value: 25,
            indeterminate: true
        });
        let root = progressBar.getHtml().get();

        expect(progressBar.isIndeterminate()).toBe(true);
        expect(root.getAttribute("data-ym-state-indeterminate")).toBe("true");
        expect(root.hasAttribute("aria-valuenow")).toBe(false);
        expect(progressBar.setIndeterminate(false)).toBe(true);
        expect(root.getAttribute("data-ym-state-indeterminate")).toBe("false");
        expect(root.getAttribute("aria-valuenow")).toBe("25");
    });

    it("clamps values through root api", () => {
        let progressBar = new ProgressBar({
            min: 0,
            max: 10,
            value: 4
        });

        expect(progressBar.setValue(12)).toBe(true);
        expect(progressBar.getValue()).toBe(10);
        expect(progressBar.setRange({
            min: 3,
            max: 8
        })).toBe(true);
        expect(progressBar.getValue()).toBe(8);
        expect(progressBar.requestSetValue("bad")).toBe(false);
    });

    it("requests semantic commands when a sender is available", () => {
        let progressBar = new ProgressBar({
            value: 20
        });
        let sender = {
            sendMessage: vi.fn()
        };

        progressBar.setRuntimeContract({
            pluginId: "ProgressBar",
            instanceId: "buildProgress",
            room: "workspace.tasks"
        });
        progressBar.setSender(sender);

        expect(progressBar.requestSetValue(40)).toBe(true);
        expect(progressBar.requestSetIndeterminate(true)).toBe(true);
        expect(sender.sendMessage).toHaveBeenNthCalledWith(1, {
            head: "job",
            body: {
                name: PROGRESS_BAR_SET_VALUE,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "ProgressBar",
                        instanceId: "buildProgress"
                    },
                    value: 40
                },
                family: "command",
                room: "workspace.tasks",
                semantic: "semantic",
                transient: false
            }
        });
        expect(sender.sendMessage).toHaveBeenNthCalledWith(2, {
            head: "job",
            body: {
                name: PROGRESS_BAR_SET_INDETERMINATE,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "ProgressBar",
                        instanceId: "buildProgress"
                    },
                    indeterminate: true
                },
                family: "command",
                room: "workspace.tasks",
                semantic: "semantic",
                transient: false
            }
        });
        expect(progressBar.getValue()).toBe(20);
        expect(progressBar.isIndeterminate()).toBe(false);
    });

    it("roundtrips state through runtime config", () => {
        let progressBar = new ProgressBar({
            state: {
                min: 1,
                max: 5,
                value: 3,
                label: "Loading",
                indeterminate: true
            }
        });

        let config = progressBar.toConfig();
        expect(config).toEqual({
            component: "ProgressBar",
            role: null,
            state: {
                min: 1,
                max: 5,
                value: 3,
                label: "Loading",
                indeterminate: true
            }
        });

        let restored = new ProgressBar();
        restored.buildFromEnvironment(createComponentTestEnvironment(config));

        expect(restored.getValueDescriptor()).toEqual({
            min: 1,
            max: 5,
            value: 3,
            ratio: 0.5,
            label: "Loading",
            indeterminate: true
        });
    });
});
