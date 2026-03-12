import {describe, expect, it} from "vitest";
import {
    createRecordReplayDebugApi,
    syncRecordReplayDebugApi
} from "../../src/bootstrap/RecordReplayDebugApi.js";

describe("RecordReplayDebugApi", () => {

    it("exposes bus-scoped recordReplay debug accessors", () => {
        let recorderLog = [{
            normalizedName: "WORKSPACE_OPEN_CONTEXT"
        }];
        let registry = {
            id: "registry"
        };
        let bus = {
            getRecordReplayDebugConfig() {
                return {
                    enabled: true
                };
            },
            getRecorderConfig() {
                return {
                    enabled: true,
                    mode: "macro-record"
                };
            },
            getReplayConfig() {
                return {
                    allow: ["WORKSPACE_OPEN_CONTEXT"],
                    delayMs: 0
                };
            },
            getReplayContributionRegistry() {
                return registry;
            },
            getRecordReplayLog() {
                return recorderLog;
            },
            getRecordReplayLogs() {
                return new Map([["__CH_BUS_RECORDER_LOG__", recorderLog]]);
            }
        };
        let api = createRecordReplayDebugApi(() => ({
            bus: bus
        }));

        expect(api.getBus()).toBe(bus);
        expect(api.getDebugConfig()).toEqual({
            enabled: true
        });
        expect(api.getRecorderConfig()).toEqual({
            enabled: true,
            mode: "macro-record"
        });
        expect(api.getReplayConfig()).toEqual({
            allow: ["WORKSPACE_OPEN_CONTEXT"],
            delayMs: 0
        });
        expect(api.getReplayContributionRegistry()).toBe(registry);
        expect(api.getRecorderLog()).toBe(recorderLog);
        expect(api.getRecorderLogs()).toEqual(new Map([["__CH_BUS_RECORDER_LOG__", recorderLog]]));
    });

    it("syncs the grouped debug namespace only when recordReplay.debug is enabled", () => {
        let target = {
            __CH_BOOTSTRAP_DEBUG__: {}
        };
        let enabledBus = {
            getRecordReplayDebugConfig() {
                return {
                    enabled: true
                };
            },
            getRecordReplayLog() {
                return [];
            },
            getRecordReplayLogs() {
                return new Map();
            }
        };

        syncRecordReplayDebugApi(target, () => ({
            bus: enabledBus
        }));
        expect(target.__CH_BOOTSTRAP_DEBUG__.recordReplay).toBeTruthy();
        expect(target.__CH_BOOTSTRAP_DEBUG__.recordReplay.getBus()).toBe(enabledBus);

        syncRecordReplayDebugApi(target, () => ({
            bus: {
                getRecordReplayDebugConfig() {
                    return {
                        enabled: false
                    };
                }
            }
        }));
        expect(target.__CH_BOOTSTRAP_DEBUG__.recordReplay).toBeUndefined();
    });

});
