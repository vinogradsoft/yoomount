import {describe, expect, it} from "vitest";
import {resolvePluginInstanceId} from "../../src/bus/PluginIdentity.js";

describe("PluginIdentity", () => {

    it("resolves runtime instance identity from canonical instance id APIs", () => {
        expect(resolvePluginInstanceId({
            getInstanceId() {
                return "liveTabs";
            },
            getInstanceName() {
                return "legacyTabs";
            },
            instanceName: "legacyTabs"
        })).toBe("liveTabs");

        expect(resolvePluginInstanceId({
            getRuntimeInstanceId() {
                return "runtimeTabs";
            }
        })).toBe("runtimeTabs");

        expect(resolvePluginInstanceId({
            instanceId: "fieldTabs"
        })).toBe("fieldTabs");
    });

    it("does not resolve legacy instanceName runtime aliases", () => {
        expect(resolvePluginInstanceId({
            getInstanceName() {
                return "legacyTabs";
            }
        })).toBe(null);

        expect(resolvePluginInstanceId({
            instanceName: "legacyTabs"
        })).toBe(null);
    });

});
