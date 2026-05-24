import {describe, expect, it} from "vitest";
import {
    ACTIVATE_DEFERRED_PLUGIN,
    DECLARE_PLUGIN_DEFINITION
} from "../../src/bus/DeferredPluginMessageNames.js";
import {
    classifyBusEnvelope,
    classifyBusMessage,
    isPlatformUiPlacementMessage
} from "../../src/bus/BusMessageClassifier.js";
import {
    EXTERNAL_PLUGIN_HOST_TOGGLE,
    INSTRUMENTS_TOGGLE_PLUGIN,
    PALETTES_TOGGLE_PLUGIN
} from "../../src/bus/PlatformUiMessageNames.js";

describe("BusMessageClassifier", () => {

    it("classifies framework provisioning, lifecycle, platform-ui and transport traffic", () => {
        expect(classifyBusEnvelope({head: "job", body: {name: "REGISTER_PLUGIN"}})).toMatchObject({
            normalizedName: "REGISTER_PLUGIN",
            family: "runtime",
            classCode: "A",
            className: "provisioning",
            frameworkOwned: true,
            channel: "bus"
        });
        expect(classifyBusMessage({name: DECLARE_PLUGIN_DEFINITION})).toMatchObject({
            normalizedName: DECLARE_PLUGIN_DEFINITION,
            classCode: "A",
            className: "provisioning",
            frameworkOwned: true,
            channel: "bus"
        });
        expect(classifyBusMessage({name: ACTIVATE_DEFERRED_PLUGIN})).toMatchObject({
            normalizedName: ACTIVATE_DEFERRED_PLUGIN,
            classCode: "A",
            className: "provisioning",
            frameworkOwned: true,
            channel: "bus"
        });
        expect(classifyBusMessage({name: "SET_PLUGIN_ACCEPTING_MESSAGES"})).toMatchObject({
            normalizedName: "SET_PLUGIN_ACCEPTING_MESSAGES",
            family: "lifecycle-policy",
            classCode: "C",
            className: "lifecycle-policy",
            frameworkOwned: true,
            channel: "bus"
        });
        expect(classifyBusMessage({name: PALETTES_TOGGLE_PLUGIN})).toMatchObject({
            normalizedName: PALETTES_TOGGLE_PLUGIN,
            family: "platform-ui",
            classCode: "F",
            className: "platform-ui",
            frameworkOwned: true,
            channel: "bus"
        });
        expect(classifyBusMessage({name: EXTERNAL_PLUGIN_HOST_TOGGLE})).toMatchObject({
            normalizedName: EXTERNAL_PLUGIN_HOST_TOGGLE,
            family: "platform-ui",
            classCode: "F",
            className: "platform-ui",
            frameworkOwned: true,
            channel: "bus"
        });
        expect(classifyBusEnvelope({head: "remote", body: {name: "ANY"}})).toMatchObject({
            channel: "transport",
            family: "transport-debug",
            classCode: "H",
            frameworkOwned: true
        });
        expect(classifyBusEnvelope({head: "remote", body: {name: "ANY", family: "command"}})).toMatchObject({
            channel: "transport",
            family: "transport-debug",
            classCode: "H",
            frameworkOwned: true
        });
    });

    it("keeps unknown domain messages as domain traffic and detects placement commands", () => {
        expect(classifyBusMessage({
            name: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document"
        })).toMatchObject({
            normalizedName: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document",
            classCode: "G",
            className: "domain",
            frameworkOwned: false
        });
        expect(isPlatformUiPlacementMessage(INSTRUMENTS_TOGGLE_PLUGIN)).toBe(true);
        expect(isPlatformUiPlacementMessage("DOCUMENT_SAVE")).toBe(false);
    });

    it("classifies transient messages as a separate semantic policy axis", () => {
        expect(classifyBusMessage({
            name: "TAB_HOVER",
            family: "command",
            transient: true
        })).toMatchObject({
            normalizedName: "TAB_HOVER",
            family: "command",
            semanticKind: "transient",
            transient: true,
            classCode: "G",
            className: "domain"
        });

        expect(classifyBusEnvelope({
            head: "job",
            body: {
                name: "TAB_PREVIEW",
                family: "event",
                semantic: "transient"
            }
        })).toMatchObject({
            normalizedName: "TAB_PREVIEW",
            family: "event",
            semanticKind: "transient",
            transient: true
        });

        expect(classifyBusMessage({
            name: "DOCUMENT_SAVE",
            family: "command"
        })).toMatchObject({
            semanticKind: "semantic",
            transient: false
        });
    });

});
