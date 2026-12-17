// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import {existsSync, readFileSync, readdirSync, statSync} from "node:fs";
import ComponentFactory from "../../src/bootstrap/ComponentFactory.js";
import PlatformBootstrap from "../../src/bootstrap/PlatformBootstrap.js";
import {createRuntimeDebugApi} from "../../src/bootstrap/RuntimeDebugApi.js";
import PluginCatalogManifestResolver from "../../src/bootstrap/PluginCatalogManifestResolver.js";
import PluginManifestModuleLoader from "../../src/bootstrap/PluginManifestModuleLoader.js";
import ReplayPresetCatalog, {
    createReplayPresetFromConfig
} from "../../src/bootstrap/ReplayPresetCatalog.js";
import RuntimeConfig from "../../src/bootstrap/RuntimeConfig.js";
import Bus from "../../src/bus/Bus.js";
import {
    createBusReplayPreflight,
    replayBusRecords
} from "../../src/bus/BusReplay.js";
import WORKSPACE_REPLAY_PRESET from "../../src/bus/WorkspaceReplayPreset.js";
import {
    PLATFORM_UI_MACRO_ALLOWLIST
} from "../../src/bus/PlatformUiReplayPolicyPack.js";
import Component from "../../src/components/Component.js";
import Container from "../../src/components/Container.js";
import DockArea from "../../src/components/DockArea.js";
import ExternalPluginHost from "../../src/components/ExternalPluginHost.js";
import FileDropZone from "../../src/components/FileDropZone.js";
import Frame from "../../src/components/Frame.js";
import HtmlSurface from "../../src/components/HtmlSurface.js";
import Palettes from "../../src/components/Palettes.js";
import SplitPane from "../../src/components/SplitPane.js";
import TabbedPane from "../../src/components/TabbedPane.js";
import {
    SPLIT_PANE_INSERT_PANE,
    SPLIT_PANE_REMOVE_PANE,
    SPLIT_PANE_SET_PANE_VISIBILITY
} from "../../src/components/SplitPaneIntentNames.js";
import {
    FRAME_BEGIN_OPERATION_NOTICE,
    FRAME_INTENT_FAMILY
} from "../../src/components/FrameIntentNames.js";
import {
    TABBED_PANE_CLOSE_TAB,
    TABBED_PANE_SELECT_TAB
} from "../../src/components/TabbedPaneIntentNames.js";
import {createRoleTemplate} from "../../src/components/ui/RoleTemplate.js";
import ThemeManager from "../../src/components/ui/ThemeManager.js";
import {STUDIO_THEME_STYLE_HREF} from "../../src/themes/studio/templateDescriptors.js";
import ComponentTransportAdapter from "../../src/components/transport/ComponentTransportAdapter.js";
import ComponentTransportParticipantFactory from "../../src/components/transport/ComponentTransportParticipantFactory.js";
import {
    WORKSPACE_HOST_CAPABILITY,
    WORKSPACE_HOST_CAPABILITY_DECLARATION
} from "../../src/planning/WorkspaceCapabilityNames.js";
import {createContainerUiStub} from "../support/componentUiStubs.js";
import {CUSTOM_SLOT_TEMPLATE_DESCRIPTOR} from "../support/customThemeDescriptors.js";

class TestRoot extends Container {

    constructor() {
        super();
        this.setUI(createContainerUiStub());
    }

}

class ProjectPanel extends Container {

    constructor() {
        super();
        this.setUI(createContainerUiStub());
        this.setName("ProjectPanel");
    }

}

class ProjectPanelTransportAdapter extends ComponentTransportAdapter {

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                PROJECT_PANEL_REFRESH: {
                    family: "command"
                }
            },
            publish: {
                PROJECT_PANEL_CHANGED: {
                    family: "fact"
                }
            },
            subscribe: {
                PROJECT_PANEL_CHANGED: {
                    family: "fact",
                    scope: "branch"
                }
            }
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                PROJECT_PANEL_REFRESH: this.acceptRefresh.bind(this)
            },
            subscribe: {
                PROJECT_PANEL_CHANGED: this.acceptChanged.bind(this)
            }
        };
    }

    acceptRefresh(event) {
        this.getComponent().lastRefreshPayload = event != null && typeof event.payload !== "undefined"
            ? event.payload
            : event != null && typeof event.meta !== "undefined"
                ? event.meta
                : null;
        return true;
    }

    acceptChanged(event) {
        this.getComponent().lastChangedPayload = event != null && typeof event.payload !== "undefined"
            ? event.payload
            : event != null && typeof event.meta !== "undefined"
                ? event.meta
                : null;
        return true;
    }

}

function loadExampleEnv(name) {
    return JSON.parse(readFileSync(new URL("../fixtures/" + name + ".json", import.meta.url), "utf8"));
}

function loadSmokeRunnerHtml() {
    return readFileSync("smoke/runner.html", "utf8");
}

function collectFilesUnder(directory) {
    if (!existsSync(directory)) {
        return [];
    }

    return readdirSync(directory).flatMap((entry) => {
        let fullPath = directory + "/" + entry;
        return statSync(fullPath).isDirectory()
            ? collectFilesUnder(fullPath)
            : [fullPath];
    });
}

function collectComponentNodes(node, output = []) {
    if (node == null || typeof node !== "object") {
        return output;
    }

    if (typeof node.component === "string") {
        output.push(node);
    }

    let children = Array.isArray(node.children) ? node.children : [];
    for (let i = 0; i < children.length; i++) {
        collectComponentNodes(children[i], output);
    }

    let layoutChildren = node.layout != null && Array.isArray(node.layout.children)
        ? node.layout.children
        : [];
    for (let i = 0; i < layoutChildren.length; i++) {
        collectComponentNodes(layoutChildren[i], output);
    }

    let slotStates = node.state != null && Array.isArray(node.state.slots)
        ? node.state.slots
        : [];
    for (let i = 0; i < slotStates.length; i++) {
        let slotChildren = Array.isArray(slotStates[i].children) ? slotStates[i].children : [];
        for (let j = 0; j < slotChildren.length; j++) {
            collectComponentNodes(slotChildren[j], output);
        }
    }

    return output;
}

function collectTopLevelStyleHrefs(env) {
    let styles = env != null && env.styles != null ? env.styles : null;
    let css = styles != null && Array.isArray(styles.css) ? styles.css : [];
    return css
        .map((entry) => entry != null ? entry.href : null)
        .filter((href) => typeof href === "string" && href.length > 0);
}

function createNoopQueueTransport() {
    return {
        postMessage() {},
        addEventListener() {},
        removeEventListener() {}
    };
}

function createSynchronousQueueTransport() {
    let listeners = new Set();
    return {
        postMessage(message) {
            let normalizedMessage = message != null
                && typeof message === "object"
                && message.body != null
                && typeof message.body === "object"
                && !Array.isArray(message.body)
                ? {
                    ...message.body,
                    name: message.body.name || message.head
                }
                : message;

            for (let listener of listeners) {
                listener({
                    data: normalizedMessage
                });
            }
        },
        addEventListener(type, listener) {
            if (type === "message" && typeof listener === "function") {
                listeners.add(listener);
            }
        },
        removeEventListener(type, listener) {
            if (type === "message") {
                listeners.delete(listener);
            }
        }
    };
}

function createNoopAssetLoader() {
    return {
        appendAll() {
            return [];
        }
    };
}

function createFrameThemeDescriptor(className) {
    return {
        html: `
            <main class="${className}" data-ym-role="frame-root">
                <header data-ym-role="frame-top"></header>
                <aside data-ym-role="frame-left"></aside>
                <section data-ym-role="frame-center"></section>
                <aside data-ym-role="frame-right"></aside>
                <footer data-ym-role="frame-bottom"></footer>
            </main>
        `,
        roles: {
            top:    '[data-ym-role="frame-top"]',
            left:   '[data-ym-role="frame-left"]',
            center: '[data-ym-role="frame-center"]',
            right:  '[data-ym-role="frame-right"]',
            bottom: '[data-ym-role="frame-bottom"]'
        },
        defaultRole: "center",
        requiredRoles: [
            "frame-root",
            "frame-top",
            "frame-left",
            "frame-center",
            "frame-right",
            "frame-bottom"
        ]
    };
}

function createFrameRoleTemplate(className) {
    return createRoleTemplate(createFrameThemeDescriptor(className));
}

function createThemeBootstrap() {
    return new PlatformBootstrap({
        queueTransportFactory() {
            return createNoopQueueTransport();
        },
        assetLoader: createNoopAssetLoader()
    });
}

describe("PlatformBootstrap", () => {

    it("rejects unhealthy runtime theme diagnostics before bootstrapping", () => {
        let created = false;
        let config = new RuntimeConfig({
            jsonObject: {
                theme: {
                    templates: []
                }
            }
        });
        let bootstrap = new PlatformBootstrap({
            frameFactory() {
                created = true;
                return new Frame();
            }
        });

        expect(() => bootstrap.bootstrap(config))
            .toThrow("Runtime config diagnostics failed: theme: invalid-runtime-theme-config");
        expect(created).toBe(false);
    });

    it("registers runtime theme templates before creating the frame", () => {
        let themeManager = ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();
        let config = new RuntimeConfig({
            jsonObject: {
                theme: {
                    templates: {
                        Frame: createFrameThemeDescriptor("config-frame")
                    }
                }
            }
        });
        let bootstrap = createThemeBootstrap();
        let runtime = null;

        try {
            themeManager.setTheme(null);

            runtime = bootstrap.bootstrap(config);

            expect(runtime.frame.getHtml().get().classList.contains("config-frame")).toBe(true);
            expect(themeManager.getTemplate("Frame")).toBe(config.getThemeConfig().templates.Frame);
        } finally {
            if (runtime != null && runtime.frame != null) {
                runtime.frame.setVisible(false);
            }
            themeManager.setTheme(previousTheme);
        }
    });

    it.each([undefined, "Desk"])("uses the Frame role map when the application name is %s", (name) => {
        const manager = ThemeManager.getInstance();
        const previous = manager.getTheme();
        const template = {
            html: '<main data-ym-role="frame-root"><aside class="controls"></aside></main>',
            roles: {right: ".controls"},
            defaultRole: "right"
        };
        const config = new RuntimeConfig({jsonObject: {
            name,
            theme: {templates: {Frame: template}},
            layout: {children: [{component: "Slider", role: "right", state: {value: 64}}]}
        }});
        let frame;
        try {
            frame = createThemeBootstrap().bootstrap(config).frame;
            const [slider] = frame.getChildrenInRole("right");
            const input = () => frame.getHtml().get().querySelector(".controls input");
            expect(input()?.value).toBe("64");
            expect(frame.toConfig().name).toBe(name);
            manager.setTemplate("Frame", createRoleTemplate({
                ...template, html: '<article><div class="controls"></div></article>'
            }));
            expect(frame.getHtml().get().tagName).toBe("ARTICLE");
            expect(frame.getChildrenInRole("right")[0]).toBe(slider);
            expect(input()?.value).toBe("64");
        } finally {
            frame?.setVisible(false);
            manager.setTheme(previous);
        }
    });

    it("registers built-in runtime theme template packs before creating the frame", () => {
        let themeManager = ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();
        let config = new RuntimeConfig({
            jsonObject: {
                theme: {
                    templatePack: "studio"
                }
            }
        });
        let bootstrap = createThemeBootstrap();
        let runtime = null;

        try {
            themeManager.setTheme(null);

            runtime = bootstrap.bootstrap(config);

            expect(runtime.frame.getHtml().get().classList.contains("studio-page__frame")).toBe(true);
            expect(themeManager.getTemplate("Palettes").html).toContain('data-ym-role="panel-root"');
        } finally {
            if (runtime != null && runtime.frame != null) {
                runtime.frame.setVisible(false);
            }
            themeManager.setTheme(previousTheme);
        }
    });

    it("applies runtime theme template overrides to components created from layout state", () => {
        let themeManager = ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();
        let bootstrap = createThemeBootstrap();
        let runtime = null;
        let config = new RuntimeConfig({
            jsonObject: {
                theme: {
                    templatePack: "studio",
                    templates: {
                        Slot: CUSTOM_SLOT_TEMPLATE_DESCRIPTOR
                    }
                },
                layout: {
                    children: [{
                        component: "Palettes",
                        role: "right",
                        state: {
                            position: "right",
                            slots: [{
                                id: "palette-custom",
                                target: {
                                    pluginId: "CustomPanel",
                                    instanceId: null
                                },
                                children: [{
                                    component: "TabbedPane",
                                    role: "control",
                                    state: {
                                        contexts: [{
                                            contextId: "custom-context",
                                            title: "Custom"
                                        }],
                                        activeContextId: "custom-context"
                                    }
                                }]
                            }]
                        }
                    }]
                }
            }
        });

        try {
            themeManager.setTheme(null);

            runtime = bootstrap.bootstrap(config);

            let palettes = runtime.frame.getChildrenInRole("right")[0];
            let slot = palettes.getSlotById("palette-custom");
            let slotRoot = slot.getHtml().get();
            let child = slot.getChildrenInRole("control")[0];

            expect(themeManager.getTemplate("Slot")).toBe(config.getThemeConfig().templates.Slot);
            expect(slotRoot.classList.contains("custom-slot")).toBe(true);
            expect(slotRoot.hasAttribute("data-dnd-draggable")).toBe(true);
            expect(slotRoot.querySelector("[data-dnd-draghandle]")).toBeInstanceOf(Element);
            expect(slotRoot.querySelector('[data-ym-role="slot-resize-handle"]')).toBeInstanceOf(Element);
            expect(child).toBeInstanceOf(TabbedPane);
            expect(child.getContextDescriptors().map((descriptor) => descriptor.label)).toEqual(["Custom"]);
        } finally {
            if (runtime != null && runtime.frame != null) {
                runtime.frame.setVisible(false);
            }
            themeManager.setTheme(previousTheme);
        }
    });

    it("preserves programmatic theme templates when runtime config has no theme templates", () => {
        let themeManager = ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();
        let bootstrap = createThemeBootstrap();
        let runtime = null;
        let programmaticFrameTemplate = createFrameRoleTemplate("programmatic-frame");

        try {
            themeManager.setTheme(null);
            expect(themeManager.setTemplate("Frame", programmaticFrameTemplate)).toBe(true);

            runtime = bootstrap.bootstrap(new RuntimeConfig({
                jsonObject: {}
            }));

            expect(runtime.frame.getHtml().get().classList.contains("programmatic-frame")).toBe(true);
            expect(themeManager.getTemplate("Frame")).toBe(programmaticFrameTemplate);
        } finally {
            if (runtime != null && runtime.frame != null) {
                runtime.frame.setVisible(false);
            }
            themeManager.setTheme(previousTheme);
        }
    });

    it("replaces the previous theme template map when runtime theme templates are declared", () => {
        let themeManager = ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();
        let bootstrap = createThemeBootstrap();
        let runtime = null;
        let staleTopBarTemplate = createRoleTemplate({
            html: '<div class="stale-top-bar" data-ym-role="top-bar-root"></div>',
            requiredRoles: ["top-bar-root"]
        });
        let config = new RuntimeConfig({
            jsonObject: {
                theme: {
                    templates: {
                        Frame: createFrameThemeDescriptor("replacement-frame")
                    }
                }
            }
        });

        try {
            themeManager.setTheme(null);
            expect(themeManager.setTemplate("TopBar", staleTopBarTemplate)).toBe(true);

            runtime = bootstrap.bootstrap(config);

            expect(runtime.frame.getHtml().get().classList.contains("replacement-frame")).toBe(true);
            expect(themeManager.getTemplate("Frame")).toBe(config.getThemeConfig().templates.Frame);
            expect(themeManager.getTemplate("TopBar")).toBe(null);
        } finally {
            if (runtime != null && runtime.frame != null) {
                runtime.frame.setVisible(false);
            }
            themeManager.setTheme(previousTheme);
        }
    });

    it("clears previous theme templates when runtime theme templates are explicitly empty", () => {
        let themeManager = ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();
        let bootstrap = createThemeBootstrap();
        let runtime = null;
        let staleFrameTemplate = createFrameRoleTemplate("stale-frame");

        try {
            themeManager.setTheme(null);
            expect(themeManager.setTemplate("Frame", staleFrameTemplate)).toBe(true);

            runtime = bootstrap.bootstrap(new RuntimeConfig({
                jsonObject: {
                    theme: {
                        templates: {}
                    }
                }
            }));

            expect(runtime.frame.getHtml().get().classList.contains("stale-frame")).toBe(false);
            expect(themeManager.getTemplate("Frame")).toBe(null);
        } finally {
            if (runtime != null && runtime.frame != null) {
                runtime.frame.setVisible(false);
            }
            themeManager.setTheme(previousTheme);
        }
    });

    it("rejects unhealthy runtime layout diagnostics before bootstrapping", () => {
        let framesCreated = 0;
        let queuesCreated = 0;
        let bootstrap = new PlatformBootstrap({
            frameFactory() {
                framesCreated++;
                return new Frame();
            },
            queueTransportFactory() {
                queuesCreated++;
                return {
                    postMessage() {},
                    addEventListener() {},
                    removeEventListener() {}
                };
            }
        });
        let config = new RuntimeConfig({
            jsonObject: {
                plugins: {
                    catalog: [],
                    assembly: []
                },
                layout: {
                    children: [{
                        component: "ProjectPanel",
                        role: "left",
                        runtime: {
                            pluginId: "DuplicatePanel",
                            instanceId: "duplicatePanel"
                        }
                    }, {
                        component: "ProjectPanel",
                        role: "right",
                        runtime: {
                            pluginId: "DuplicatePanel",
                            instanceId: "duplicatePanel"
                        }
                    }]
                }
            }
        });

        expect(() => bootstrap.bootstrap(config))
            .toThrow("Runtime config diagnostics failed: layout: duplicate-layout-runtime-target");
        expect(framesCreated).toBe(0);
        expect(queuesCreated).toBe(0);
    });

    it("rejects unhealthy plugin assembly diagnostics before bootstrapping", () => {
        let framesCreated = 0;
        let queuesCreated = 0;
        let bootstrap = new PlatformBootstrap({
            frameFactory() {
                framesCreated++;
                return new Frame();
            },
            queueTransportFactory() {
                queuesCreated++;
                return {
                    postMessage() {},
                    addEventListener() {},
                    removeEventListener() {}
                };
            }
        });
        let config = new RuntimeConfig({
            jsonObject: {
                plugins: {
                    catalog: [],
                    assembly: [{
                        target: {
                            pluginId: "MissingPanel",
                            instanceId: "missingPanel"
                        }
                    }]
                },
                layout: {
                    children: []
                }
            }
        });

        expect(() => bootstrap.bootstrap(config))
            .toThrow("Runtime config diagnostics failed: assembly: missing-catalog-definition");
        expect(framesCreated).toBe(0);
        expect(queuesCreated).toBe(0);
    });

    it("wires record/replay presets from runtime config into the bus instance", () => {
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            },
            replayPresetCatalog: new ReplayPresetCatalog({
                presets: [WORKSPACE_REPLAY_PRESET]
            })
        });
        let bus = {
            replayContributionRegistry: null,
            replayConfig: null,
            recorderConfig: null,
            recordReplayDebugConfig: null,
            setReplayContributionRegistry(registry) {
                this.replayContributionRegistry = registry;
            },
            getReplayContributionRegistry() {
                return this.replayContributionRegistry;
            },
            setReplayConfig(config) {
                this.replayConfig = config;
            },
            getReplayConfig() {
                return this.replayConfig;
            },
            setRecorderConfig(config) {
                this.recorderConfig = config;
            },
            getRecorderConfig() {
                return this.recorderConfig;
            },
            setRecordReplayDebugConfig(config) {
                this.recordReplayDebugConfig = config;
            },
            getRecordReplayDebugConfig() {
                return this.recordReplayDebugConfig;
            }
        };
        let config = new RuntimeConfig({
            jsonObject: {
                automation: {
                    recordReplay: {
                        presets: [{id: "workspace"}],
                        replay: {
                            allowlistProfile: "session",
                            delayMs: 12
                        },
                        recorder: {
                            enabled: true,
                            mode: "macro-record",
                            allowlistProfile: "session"
                        },
                        debug: {
                            enabled: true
                        }
                    }
                }
            }
        });

        bootstrap.applyRecordReplayAssembly(config, bus);

        expect(bus.getReplayContributionRegistry()).toBeTruthy();
        expect(bus.getReplayContributionRegistry().getDefaultMacroRecordAllowlist()).toEqual([
            ...PLATFORM_UI_MACRO_ALLOWLIST,
            "WORKSPACE_OPEN_CONTEXT"
        ]);
        expect(bus.getReplayConfig()).toEqual({
            allowlistProfile: "session",
            allow: [
                ...PLATFORM_UI_MACRO_ALLOWLIST,
                "WORKSPACE_OPEN_CONTEXT",
                "WORKSPACE_SELECT_CONTEXT",
                "WORKSPACE_SET_ACTIVE_VIEW"
            ],
            allowFamilies: ["command"],
            allowRooms: ["workspace.host"],
            excludeNames: [],
            excludeFamilies: [],
            excludeRooms: [],
            remap: {
                contextIds: {},
                instanceIds: {},
                rules: []
            },
            includeTransient: false,
            delayMs: 12
        });
        expect(bus.getRecorderConfig()).toEqual(expect.objectContaining({
            enabled: true,
            mode: "macro-record",
            allowlistProfile: "session",
            allow: [
                ...PLATFORM_UI_MACRO_ALLOWLIST,
                "WORKSPACE_OPEN_CONTEXT",
                "WORKSPACE_SELECT_CONTEXT",
                "WORKSPACE_SET_ACTIVE_VIEW"
            ],
            allowFamilies: ["command"],
            allowRooms: ["workspace.host"],
            excludeNames: [],
            excludeFamilies: [],
            excludeRooms: []
        }));
        expect(bus.getRecordReplayDebugConfig()).toEqual({
            enabled: true
        });
    });

    it("wires project-level inline replay presets from env config", () => {
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let bus = {
            replayContributionRegistry: null,
            replayConfig: null,
            recorderConfig: null,
            recordReplayDebugConfig: null,
            setReplayContributionRegistry(registry) {
                this.replayContributionRegistry = registry;
            },
            getReplayContributionRegistry() {
                return this.replayContributionRegistry;
            },
            setReplayConfig(config) {
                this.replayConfig = config;
            },
            getReplayConfig() {
                return this.replayConfig;
            },
            setRecorderConfig(config) {
                this.recorderConfig = config;
            },
            getRecorderConfig() {
                return this.recorderConfig;
            },
            setRecordReplayDebugConfig(config) {
                this.recordReplayDebugConfig = config;
            }
        };
        let config = new RuntimeConfig({
            jsonObject: {
                automation: {
                    recordReplay: {
                        presets: [{
                            id: "vector-room",
                            macroRecordAllowlists: {
                                default: ["SELECTION_CHANGED"],
                                session: ["SELECTION_CHANGED", "SET_WIDTH"]
                            },
                            recorder: {
                                allowFamilies: ["fact", "command"],
                                allowRooms: ["editor.vector"]
                            },
                            replay: {
                                allowRooms: ["editor.vector"],
                                causalityPolicy: {
                                    blockGraphWarnings: ["causality-cycle"]
                                },
                                remap: {
                                    instanceIds: {
                                        "vector-recorded": "vector-live"
                                    }
                                }
                            }
                        }],
                        replay: {
                            allowlistProfile: "session",
                            delayMs: 5
                        },
                        recorder: {
                            enabled: true,
                            mode: "macro-record",
                            allowlistProfile: "session"
                        }
                    }
                }
            }
        });

        bootstrap.applyRecordReplayAssembly(config, bus);

        expect(bus.getReplayContributionRegistry().getPolicyPacks().map((pack) => pack.id)).toEqual([
            "platform-ui",
            "runtime-plugin-definitions",
            "vector-room"
        ]);
        expect(bus.getReplayContributionRegistry().getDefaultMacroReplayAllowlist()).toEqual([
            ...PLATFORM_UI_MACRO_ALLOWLIST,
            "SELECTION_CHANGED"
        ]);
        expect(bus.getReplayContributionRegistry().getReplayPolicyConfig()).toMatchObject({
            allow: PLATFORM_UI_MACRO_ALLOWLIST,
            allowRooms: ["editor.vector"],
            causalityPolicy: {
                blockGraphWarnings: ["causality-cycle"]
            }
        });
        expect(bus.getReplayContributionRegistry().getReplayRemapConfig()).toMatchObject({
            instanceIds: {
                "vector-recorded": "vector-live"
            }
        });
        expect(bus.getReplayConfig()).toMatchObject({
            allowlistProfile: "session",
            allow: [
                ...PLATFORM_UI_MACRO_ALLOWLIST,
                "SELECTION_CHANGED",
                "SET_WIDTH"
            ],
            allowRooms: ["editor.vector"],
            delayMs: 5
        });
        expect(bus.getRecorderConfig()).toMatchObject({
            enabled: true,
            mode: "macro-record",
            allowlistProfile: "session",
            allow: [
                ...PLATFORM_UI_MACRO_ALLOWLIST,
                "SELECTION_CHANGED",
                "SET_WIDTH"
            ],
            allowFamilies: ["fact", "command"],
            allowRooms: ["editor.vector"]
        });
    });

    it("wires registered project-level replay presets by id", () => {
        let projectPreset = createReplayPresetFromConfig({
            id: "project-vector-room",
            macroRecordAllowlists: {
                default: ["PROJECT_SELECTED"],
                session: ["PROJECT_SELECTED", "PROJECT_APPLY_STYLE"]
            },
            recorder: {
                allowFamilies: ["fact", "command"],
                allowRooms: ["project.vector"]
            },
            replay: {
                allowRooms: ["project.vector"],
                causalityPolicy: {
                    blockGraphWarnings: ["self-causation", "causality-cycle"]
                },
                remap: {
                    contextIds: {
                        "recorded-context": "live-context"
                    },
                    instanceIds: {
                        "recorded-vector-editor": "live-vector-editor"
                    }
                }
            }
        });
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            },
            replayPresetCatalog: new ReplayPresetCatalog({
                presets: [projectPreset]
            })
        });
        let bus = {
            replayContributionRegistry: null,
            replayConfig: null,
            recorderConfig: null,
            recordReplayDebugConfig: null,
            setReplayContributionRegistry(registry) {
                this.replayContributionRegistry = registry;
            },
            getReplayContributionRegistry() {
                return this.replayContributionRegistry;
            },
            setReplayConfig(config) {
                this.replayConfig = config;
            },
            getReplayConfig() {
                return this.replayConfig;
            },
            setRecorderConfig(config) {
                this.recorderConfig = config;
            },
            getRecorderConfig() {
                return this.recorderConfig;
            },
            setRecordReplayDebugConfig(config) {
                this.recordReplayDebugConfig = config;
            }
        };
        let config = new RuntimeConfig({
            jsonObject: {
                automation: {
                    recordReplay: {
                        presets: ["project-vector-room"],
                        replay: {
                            allowlistProfile: "session"
                        },
                        recorder: {
                            enabled: true,
                            mode: "macro-record",
                            allowlistProfile: "session"
                        }
                    }
                }
            }
        });

        bootstrap.applyRecordReplayAssembly(config, bus);

        expect(bus.getReplayContributionRegistry().getPolicyPacks().map((pack) => pack.id)).toEqual([
            "platform-ui",
            "runtime-plugin-definitions",
            "project-vector-room"
        ]);
        expect(bus.getReplayContributionRegistry().getReplayPolicyConfig()).toMatchObject({
            allow: PLATFORM_UI_MACRO_ALLOWLIST,
            allowRooms: ["project.vector"],
            causalityPolicy: {
                blockGraphWarnings: ["self-causation", "causality-cycle"]
            }
        });
        expect(bus.getReplayContributionRegistry().getReplayRemapConfig()).toMatchObject({
            contextIds: {
                "recorded-context": "live-context"
            },
            instanceIds: {
                "recorded-vector-editor": "live-vector-editor"
            }
        });
        expect(bus.getReplayConfig()).toMatchObject({
            allowlistProfile: "session",
            allow: [
                ...PLATFORM_UI_MACRO_ALLOWLIST,
                "PROJECT_SELECTED",
                "PROJECT_APPLY_STYLE"
            ],
            allowRooms: ["project.vector"]
        });
        expect(bus.getRecorderConfig()).toMatchObject({
            enabled: true,
            mode: "macro-record",
            allowlistProfile: "session",
            allow: [
                ...PLATFORM_UI_MACRO_ALLOWLIST,
                "PROJECT_SELECTED",
                "PROJECT_APPLY_STYLE"
            ],
            allowFamilies: ["fact", "command"],
            allowRooms: ["project.vector"]
        });
    });

    it("wires plugin manifest replay policies into the bus registry", () => {
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let bus = {
            replayContributionRegistry: null,
            replayConfig: null,
            recorderConfig: null,
            recordReplayDebugConfig: null,
            setReplayContributionRegistry(registry) {
                this.replayContributionRegistry = registry;
            },
            getReplayContributionRegistry() {
                return this.replayContributionRegistry;
            },
            setReplayConfig(config) {
                this.replayConfig = config;
            },
            setRecorderConfig(config) {
                this.recorderConfig = config;
            },
            setRecordReplayDebugConfig(config) {
                this.recordReplayDebugConfig = config;
            }
        };
        let config = new RuntimeConfig({
            jsonObject: {
                automation: {
                    recordReplay: {
                        recorder: {
                            enabled: true,
                            mode: "macro-record"
                        }
                    }
                },
                plugins: {
                    catalog: [{
                        manifest: {
                            identity: {
                                id: "doc.panel",
                                version: "0.1.0",
                                title: "Document Panel"
                            },
                            runtime: {
                                visual: true,
                                lazyLoad: false
                            },
                            transport: {
                                accept: {
                                    DOCUMENT_SAVE: {
                                        family: "command",
                                        room: "workspace.document",
                                        recordable: true,
                                        replayable: true
                                    }
                                },
                                publish: {},
                                subscribe: {}
                            },
                            replay: {
                                recorder: {
                                    allowRooms: ["workspace.document"]
                                },
                                replay: {
                                    allowFamilies: ["command"],
                                    allowRooms: ["workspace.document"],
                                    remap: {
                                        instanceIds: {
                                            "doc-recorded": "doc-live"
                                        }
                                    }
                                }
                            },
                            capabilities: [],
                            requires: {
                                capabilities: [],
                                optionalCapabilities: []
                            },
                            config: {
                                schema: {},
                                defaults: {}
                            }
                        }
                    }],
                    assembly: [{
                        target: {
                            pluginId: "doc.panel",
                            instanceId: null
                        }
                    }]
                }
            }
        });

        bootstrap.applyRecordReplayAssembly(config, bus);

        expect(bus.getReplayContributionRegistry()).toBeTruthy();
        expect(bus.getReplayContributionRegistry().getDefaultMacroRecordAllowlist()).toEqual([
            ...PLATFORM_UI_MACRO_ALLOWLIST,
            "DOCUMENT_SAVE"
        ]);
        expect(bus.getReplayContributionRegistry().getDefaultMacroReplayAllowlist()).toEqual([
            ...PLATFORM_UI_MACRO_ALLOWLIST,
            "DOCUMENT_SAVE"
        ]);
        expect(bus.getReplayContributionRegistry().getRecorderPolicyConfig()).toMatchObject({
            allow: [
                ...PLATFORM_UI_MACRO_ALLOWLIST,
                "DOCUMENT_SAVE"
            ],
            allowRooms: ["workspace.document"]
        });
        expect(bus.getReplayContributionRegistry().getReplayPolicyConfig()).toMatchObject({
            allow: [
                ...PLATFORM_UI_MACRO_ALLOWLIST,
                "DOCUMENT_SAVE"
            ],
            allowFamilies: ["command"],
            allowRooms: ["workspace.document"]
        });
        expect(bus.getReplayContributionRegistry().getReplayRemapConfig()).toMatchObject({
            instanceIds: {
                "doc-recorded": "doc-live"
            }
        });
    });

    it("uses live runtime component definitions as replay policy defaults", () => {
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let bus = new Bus();
        let config = new RuntimeConfig({
            jsonObject: {
                automation: {
                    recordReplay: {
                        recorder: {
                            enabled: true,
                            mode: "macro-record"
                        }
                    }
                }
            }
        });
        let environment = bootstrap.createEnvironment({
            children: [{
                component: "TabbedPane",
                role: "center",
                runtime: {
                    pluginId: "WorkspaceTabs",
                    instanceId: "workspaceTabs",
                    room: "workspace.host",
                    transport: {
                        accept: {
                            [TABBED_PANE_SELECT_TAB]: {
                                family: "command"
                            }
                        },
                        publish: {},
                        subscribe: {}
                    },
                    capabilities: []
                }
            }]
        });
        let root = new TestRoot();

        bootstrap.applyRecordReplayAssembly(config, bus);
        bootstrap.bindEnvironmentToRuntime(environment, bus);
        root.buildFromEnvironment(environment);

        expect(bus.getReplayContributionRegistry().getDefaultMacroRecordAllowlist({bus})).toEqual([
            ...PLATFORM_UI_MACRO_ALLOWLIST,
            TABBED_PANE_SELECT_TAB
        ]);
        expect(bus.getReplayContributionRegistry().getDefaultMacroReplayAllowlist({bus})).toEqual([
            ...PLATFORM_UI_MACRO_ALLOWLIST,
            TABBED_PANE_SELECT_TAB
        ]);
        expect(bus.getPluginDefinitionRegistry().getDefinition({
            pluginId: "WorkspaceTabs",
            instanceId: "workspaceTabs"
        }).transport.accept[TABBED_PANE_SELECT_TAB]).toMatchObject({
            family: "command",
            room: "workspace.host",
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });
    });

    it("creates the bus from a queue transport instead of a worker url", () => {
        let receivedTransport = null;
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            },
            busFactory(queueTransport) {
                receivedTransport = queueTransport;
                return {
                    getSender() {
                        return {};
                    }
                };
            },
            queueTransportFactory(config) {
                return {
                    config: config,
                    postMessage() {},
                    addEventListener() {},
                    removeEventListener() {}
                };
            }
        });

        let bus = bootstrap.createBus({
            type: "worker",
            url: "/queue.js"
        });

        expect(bus).toBeTruthy();
        expect(receivedTransport).toEqual({
            config: {
                type: "worker",
                url: "/queue.js"
            },
            postMessage: expect.any(Function),
            addEventListener: expect.any(Function),
            removeEventListener: expect.any(Function)
        });
    });

    it("wires causality policy from automation config into the bus instance", () => {
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let bus = bootstrap.createBus(new RuntimeConfig({
            jsonObject: {
                automation: {
                    causalityPolicy: {
                        maxRepeatedSignaturePerCorrelation: 7,
                        maxTrackedCorrelations: 11,
                        blockGraphWarnings: ["causality-cycle"]
                    }
                }
            },
            queueTransport: {
                type: "local"
            }
        }));

        expect(bus.getCausalityPolicy()).toMatchObject({
            mode: "throw",
            maxRepeatedSignaturePerCorrelation: 7,
            maxTrackedCorrelations: 11,
            blockGraphWarnings: ["causality-cycle"]
        });
    });

    it("publishes normalized plugin assembly instead of raw plugin arrays", () => {
        let published = null;
        let storedAssembly = null;
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            },
            pluginPublisherFactory() {
                return {
                    publishAll(value) {
                        published = value;
                        return "session-1";
                    }
                };
            }
        });
        let config = new RuntimeConfig({
            jsonObject: {
                plugins: {
                    catalog: [{
                        pluginId: "plug.viewer",
                        pluginType: "visible",
                        runtime: {
                            lazyLoad: true
                        },
                        self: {
                            src: "dist/viewer.js",
                            type: "module"
                        },
                        transport: {
                            accept: {
                                OPEN: {}
                            },
                            publish: [],
                            subscribe: []
                        }
                    }],
                    assembly: [{
                        target: {
                            pluginId: "plug.viewer",
                            instanceId: null
                        },
                        activation: {
                            eager: false
                        }
                    }]
                }
            }
        });

        bootstrap.publishConfiguredPlugins(config, {
            getSender() {
                return {};
            },
            getPluginAssemblyRegistry() {
                return {
                    replaceAll(entries) {
                        storedAssembly = entries;
                    }
                };
            }
        });

        expect(published.catalog.getDefinition("plug.viewer")).toMatchObject({
            pluginId: "plug.viewer",
            runtime: {
                lazyLoad: true
            }
        });
        expect(published.assembly).toEqual([{
            target: {
                pluginId: "plug.viewer",
                instanceId: null
            },
            activation: {
                eager: false
            },
            presentation: {},
            menus: [],
            overrides: {}
        }]);
        expect(storedAssembly).toEqual(published.assembly);
    });

    it("registers generic runtime component definitions before registering component plugins in the bus", () => {
        let listener = null;
        let publishedDefinitions = [];
        let registeredPlugins = [];
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let environment = {
            addCreationListener(value) {
                listener = value;
            }
        };
        let bus = {
            getPluginDefinitionRegistry() {
                return {
                    upsert(definition) {
                        publishedDefinitions.push(definition);
                    }
                };
            },
            registerPlugin(plugin) {
                registeredPlugins.push(plugin);
            }
        };
        let component = new TabbedPane();

        bootstrap.bindEnvironmentToRuntime(environment, bus);
        listener.componentCreated({
            getValue() {
                return component;
            }
        });

        expect(component.bus).toBe(bus);
        expect(publishedDefinitions).toHaveLength(1);
        expect(publishedDefinitions[0]).toMatchObject({
            pluginId: "TabbedPane",
            transport: {
                accept: {},
                publish: {},
                subscribe: {}
            },
            manifest: {
                capabilities: []
            }
        });
        expect(registeredPlugins).toHaveLength(1);
        expect(registeredPlugins[0]).not.toBe(component);
        expect(registeredPlugins[0].getName()).toBe("TabbedPane");
    });

    it("registers quiet runtime components as plugins with empty transport", () => {
        let listener = null;
        let publishedDefinitions = [];
        let registeredPlugins = [];
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let environment = {
            addCreationListener(value) {
                listener = value;
            }
        };
        let bus = {
            getPluginDefinitionRegistry() {
                return {
                    upsert(definition) {
                        publishedDefinitions.push(definition);
                    }
                };
            },
            registerPlugin(plugin) {
                registeredPlugins.push(plugin);
            }
        };
        let component = new Component();
        component.setName("PlainPanel");

        bootstrap.bindEnvironmentToRuntime(environment, bus);
        listener.componentCreated({
            getValue() {
                return component;
            }
        });

        expect(publishedDefinitions).toHaveLength(1);
        expect(publishedDefinitions[0]).toMatchObject({
            pluginId: "PlainPanel",
            transport: {
                accept: {},
                publish: {},
                subscribe: {}
            }
        });
        expect(registeredPlugins).toEqual([component]);
    });

    it("registers same component class as separate plugin definitions when runtime plugin ids differ", () => {
        let listener = null;
        let publishedDefinitions = [];
        let registeredPlugins = [];
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let environment = {
            addCreationListener(value) {
                listener = value;
            }
        };
        let bus = {
            getPluginDefinitionRegistry() {
                return {
                    upsert(definition) {
                        publishedDefinitions.push(definition);
                    }
                };
            },
            registerPlugin(plugin) {
                registeredPlugins.push(plugin);
            }
        };
        let workspace = new TabbedPane();
        let inspector = new TabbedPane();
        workspace.setRuntimeContract({
            pluginId: "WorkspaceTabs",
            instanceId: "workspaceTabs",
            room: "workspace.host",
            transport: {
                accept: {
                    WORKSPACE_SELECT_TAB: {
                        family: "command"
                    }
                },
                publish: {},
                subscribe: {}
            },
            capabilities: [WORKSPACE_HOST_CAPABILITY_DECLARATION]
        });
        inspector.setRuntimeContract({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs",
            transport: {},
            capabilities: []
        });

        bootstrap.bindEnvironmentToRuntime(environment, bus);
        listener.componentCreated({
            getValue() {
                return workspace;
            }
        });
        listener.componentCreated({
            getValue() {
                return inspector;
            }
        });

        expect(publishedDefinitions.map((definition) => definition.pluginId)).toEqual([
            "WorkspaceTabs",
            "InspectorTabs"
        ]);
        expect(publishedDefinitions[0]).toMatchObject({
            pluginId: "WorkspaceTabs",
            transport: {
                accept: {
                    WORKSPACE_SELECT_TAB: {
                        family: "command",
                        room: "workspace.host"
                    }
                }
            },
            manifest: {
                capabilities: [WORKSPACE_HOST_CAPABILITY_DECLARATION]
            }
        });
        expect(publishedDefinitions[1]).toMatchObject({
            pluginId: "InspectorTabs",
            transport: {
                accept: {},
                publish: {},
                subscribe: {}
            },
            manifest: {
                capabilities: []
            }
        });
        expect(registeredPlugins).toHaveLength(2);
        expect(registeredPlugins[0].getPluginId()).toBe("WorkspaceTabs");
        expect(registeredPlugins[1].getPluginId()).toBe("InspectorTabs");
        expect(registeredPlugins[0].getInstanceId()).toBe("workspaceTabs");
        expect(registeredPlugins[1].getInstanceId()).toBe("inspectorTabs");
    });

    it("resolves workspace-host capability from the configured tabbed pane runtime participant", () => {
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let bus = new Bus();
        let environment = bootstrap.createEnvironment({
            children: [{
                component: "TabbedPane",
                role: "center",
                runtime: {
                    pluginId: "WorkspaceTabs",
                    instanceId: "workspaceTabs",
                    room: "workspace.host",
                    capabilities: [WORKSPACE_HOST_CAPABILITY_DECLARATION]
                }
            }, {
                component: "TabbedPane",
                role: "right",
                runtime: {
                    pluginId: "InspectorTabs",
                    instanceId: "inspectorTabs",
                    room: "workspace.inspector.tabs",
                    capabilities: []
                }
            }]
        });
        let root = new TestRoot();

        bootstrap.bindEnvironmentToRuntime(environment, bus);
        root.buildFromEnvironment(environment);

        let resolution = bus.getCapabilityResolver().resolve(WORKSPACE_HOST_CAPABILITY, {
            scope: "global"
        });
        let inspector = bus.getPluginInstanceResolver().resolve({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs"
        });

        expect(resolution.provider).toMatchObject({
            pluginId: "WorkspaceTabs",
            instanceId: "workspaceTabs"
        });
        expect(resolution.api.openContext({
            contextId: "ctx-a",
            title: "A"
        })).toEqual({
            index: 0,
            contextId: "ctx-a"
        });
        expect(inspector.getCapabilityApi(WORKSPACE_HOST_CAPABILITY)).toBe(null);
    });

    it("builds a runtime plugin tree from env with project components and repeated component classes", () => {
        let publishedDefinitions = [];
        let registeredPlugins = [];
        let componentFactory = new ComponentFactory({
            ProjectPanel: ProjectPanel
        });
        let bootstrap = new PlatformBootstrap({
            componentFactory: componentFactory,
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let environment = bootstrap.createEnvironment({
            children: [
                {
                    component: "ProjectPanel",
                    role: "left",
                    runtime: {
                        pluginId: "LeftPanel",
                        instanceId: "leftPanel",
                        room: "workspace.left"
                    }
                },
                {
                    component: "TabbedPane",
                    role: "left",
                    runtime: {
                        pluginId: "InspectorTabs",
                        instanceId: "inspectorTabs",
                        room: "workspace.inspector.tabs",
                        transport: {},
                        capabilities: []
                    }
                },
                {
                    component: "ProjectPanel",
                    role: "center",
                    runtime: {
                        pluginId: "EditorHost",
                        instanceId: "editorHost",
                        room: "editor.host"
                    },
                    children: [
                        {
                            component: "TabbedPane",
                            role: "details",
                            runtime: {
                                pluginId: "EditorDetailsTabs",
                                instanceId: "editorDetailsTabs",
                                room: "editor.details.tabs",
                                transport: {},
                                capabilities: []
                            }
                        }
                    ]
                }
            ]
        });
        let root = new TestRoot();
        let bus = {
            getPluginDefinitionRegistry() {
                return {
                    upsert(definition) {
                        publishedDefinitions.push(definition);
                    }
                };
            },
            registerPlugin(plugin) {
                registeredPlugins.push(plugin);
            }
        };

        bootstrap.bindEnvironmentToRuntime(environment, bus);
        root.buildFromEnvironment(environment);

        expect(root.getChildrenInRole("left")).toHaveLength(2);
        expect(root.getChildrenInRole("center")).toHaveLength(1);
        expect(publishedDefinitions.map((definition) => definition.pluginId).sort()).toEqual([
            "EditorDetailsTabs",
            "EditorHost",
            "InspectorTabs",
            "LeftPanel"
        ]);
        expect(registeredPlugins.map((plugin) => {
            if (typeof plugin.getPluginId === "function") {
                return plugin.getPluginId();
            }
            if (typeof plugin.getRuntimePluginId === "function") {
                return plugin.getRuntimePluginId();
            }
            return null;
        }).sort()).toEqual([
            "EditorDetailsTabs",
            "EditorHost",
            "InspectorTabs",
            "LeftPanel"
        ]);
        expect(root.toConfig().children[0]).toMatchObject({
            component: "ProjectPanel",
            role: "left",
            runtime: {
                pluginId: "LeftPanel",
                instanceId: "leftPanel",
                room: "workspace.left"
            }
        });
        expect(root.toConfig().children[2].children[0]).toMatchObject({
            component: "TabbedPane",
            role: "details",
            runtime: {
                pluginId: "EditorDetailsTabs",
                instanceId: "editorDetailsTabs",
                room: "editor.details.tabs",
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {}
                },
                capabilities: []
            }
        });
    });

    it("keeps environment definition scoped while building nested component nodes", () => {
        let bootstrap = new PlatformBootstrap({
            componentFactory: new ComponentFactory({
                ProjectPanel: ProjectPanel
            }),
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let rootDefinition = {
            name: "scoped-env",
            children: [{
                component: "ProjectPanel",
                role: "center",
                runtime: {
                    pluginId: "EditorHost",
                    instanceId: "editorHost",
                    room: "editor.host"
                },
                children: [{
                    component: "TabbedPane",
                    role: "details",
                    runtime: {
                        pluginId: "EditorDetailsTabs",
                        instanceId: "editorDetailsTabs",
                        room: "editor.details.tabs"
                    }
                }]
            }]
        };
        let environment = bootstrap.createEnvironment(rootDefinition);
        let root = new TestRoot();

        root.buildFromEnvironment(environment);

        expect(environment.getDefinition()).toEqual(rootDefinition);
        expect(root.toConfig().children[0].children[0]).toMatchObject({
            component: "TabbedPane",
            role: "details"
        });
    });

    it("preserves configured component construction names in env roundtrip", () => {
        class AliasPanel extends ProjectPanel {
        }

        let bootstrap = new PlatformBootstrap({
            componentFactory: new ComponentFactory({
                ProjectPanelAlias: AliasPanel
            }),
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let environment = bootstrap.createEnvironment({
            children: [{
                component: "ProjectPanelAlias",
                role: "left",
                runtime: {
                    pluginId: "AliasPanelRuntime",
                    instanceId: "aliasPanel",
                    room: "workspace.alias.panel"
                }
            }]
        });
        let root = new TestRoot();

        root.buildFromEnvironment(environment);

        expect(root.getChildrenInRole("left")[0]).toBeInstanceOf(AliasPanel);
        expect(root.toConfig().children[0]).toMatchObject({
            component: "ProjectPanelAlias",
            role: "left",
            runtime: {
                pluginId: "AliasPanelRuntime",
                instanceId: "aliasPanel",
                room: "workspace.alias.panel"
            }
        });
    });

    it("preserves runtime config envelope while exporting current frame layout", () => {
        let jsonObject = {
            name: "layout-env",
            title: "Layout Env",
            description: "Runtime envelope",
            mountSelector: "#app2",
            platform: {
                builtinDocumentWorkbench: {
                    enabled: false
                }
            },
            styles: {
                css: [{
                    href: STUDIO_THEME_STYLE_HREF,
                    rel: "stylesheet"
                }]
            },
            plugins: {
                catalog: [{
                    manifestRef: "/dist/project.manifest.js",
                    self: {
                        src: "/dist/project.js",
                        type: "text/javascript"
                    }
                }],
                assembly: [{
                    target: {
                        pluginId: "ProjectPlugin",
                        instanceId: null
                    },
                    activation: {
                        eager: true
                    }
                }]
            },
            automation: {
                recordReplay: {
                    presets: [{
                        id: "workspace"
                    }]
                }
            },
            layout: {
                children: [{
                    component: "ProjectPanel",
                    role: "left",
                    runtime: {
                        pluginId: "LeftPanel",
                        instanceId: "leftPanel",
                        room: "workspace.left"
                    }
                }]
            }
        };
        let bootstrap = new PlatformBootstrap({
            componentFactory: new ComponentFactory({
                ProjectPanel: ProjectPanel
            }),
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let frame = new Frame();
        let runtimeConfig = new RuntimeConfig({
            jsonObject: jsonObject
        });
        let environment = bootstrap.createEnvironment(runtimeConfig.getFrameEnvironmentDefinition());
        let rightPanel = new ProjectPanel();

        frame.setRuntimeConfig(runtimeConfig);
        frame.buildFromEnvironment(environment);
        rightPanel.setComponentConfigName("ProjectPanel");
        frame.addTo("right", rightPanel);

        let exported = frame.toConfig();

        expect(exported).toMatchObject({
            name: "layout-env",
            title: "Layout Env",
            description: "Runtime envelope",
            mountSelector: "#app2",
            platform: jsonObject.platform,
            styles: jsonObject.styles,
            plugins: jsonObject.plugins,
            automation: jsonObject.automation
        });
        expect(exported).not.toHaveProperty("children");
        expect(exported.layout.children).toHaveLength(2);
        expect(exported.layout.children[0]).toMatchObject({
            component: "ProjectPanel",
            role: "left",
            runtime: {
                pluginId: "LeftPanel",
                instanceId: "leftPanel",
                room: "workspace.left"
            }
        });
        expect(exported.layout.children[1]).toMatchObject({
            component: "ProjectPanel",
            role: "right"
        });

        exported.plugins.catalog[0].self.src = "/dist/changed.js";
        expect(jsonObject.plugins.catalog[0].self.src).toBe("/dist/project.js");
        expect(jsonObject.layout.children).toHaveLength(1);
    });

    it("builds and exports component trees through the layout section", () => {
        let jsonObject = {
            name: "layout-section-env",
            title: "Layout Section Env",
            mountSelector: "#app2",
            theme: {
                templatePack: "studio"
            },
            platform: {
                builtinDocumentWorkbench: {
                    enabled: false
                }
            },
            plugins: {
                catalog: [],
                assembly: []
            },
            layout: {
                runtime: {
                    pluginId: "RootFrame",
                    instanceId: "rootFrame",
                    room: "workspace.frame"
                },
                roleOverrides: {
                    right: "[data-ym-role='right']"
                },
                children: [{
                    component: "ProjectPanel",
                    role: "left",
                    runtime: {
                        pluginId: "LeftPanel",
                        instanceId: "leftPanel",
                        room: "workspace.left"
                    }
                }, {
                    component: "ExternalPluginHost",
                    role: "center",
                    runtime: {
                        pluginId: "ReactEditorHost",
                        instanceId: "reactEditorHost",
                        room: "workspace.react.editor.host"
                    },
                    state: {
                        target: {
                            pluginId: "ReactEditor",
                            instanceId: "reactEditor"
                        }
                    }
                }]
            }
        };
        let runtimeConfig = new RuntimeConfig({
            jsonObject: jsonObject
        });
        let bootstrap = new PlatformBootstrap({
            componentFactory: new ComponentFactory({
                ProjectPanel: ProjectPanel
            }),
            queueTransportFactory() {
                return {
                    postMessage() {},
                    addEventListener() {},
                    removeEventListener() {}
                };
            },
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });

        expect(runtimeConfig.getLayoutConfig()).toEqual(jsonObject.layout);
        expect(runtimeConfig.getFrameEnvironmentDefinition().children).toEqual(jsonObject.layout.children);
        expect(runtimeConfig.getFrameEnvironmentDefinition().runtime).toEqual(jsonObject.layout.runtime);

        let runtime = bootstrap.bootstrap(runtimeConfig);
        expect(runtime.bus.getPluginDefinitionRegistry().getDefinition({
            pluginId: "RootFrame",
            instanceId: "rootFrame"
        })).toMatchObject({
            transport: {
                accept: {
                    [FRAME_BEGIN_OPERATION_NOTICE]: {
                        family: FRAME_INTENT_FAMILY,
                        room: "workspace.frame",
                        semantic: "transient",
                        transient: true,
                        recordable: false,
                        replayable: false
                    }
                }
            }
        });
        expect(runtime.bus.getMessageRouter().dispatch({
            name: FRAME_BEGIN_OPERATION_NOTICE,
            family: FRAME_INTENT_FAMILY,
            room: "workspace.frame",
            meta: {
                target: {
                    pluginId: "RootFrame",
                    instanceId: "rootFrame"
                },
                noticeId: "indexing",
                color: "rgb(0 148 207 / 0.16)"
            }
        })).toBe(true);
        expect(runtime.frame.getActiveOperationNotice()).toMatchObject({
            id: "indexing",
            color: "rgb(0 148 207 / 0.16)"
        });

        let rightPanel = new ProjectPanel();
        rightPanel.setComponentConfigName("ProjectPanel");
        runtime.frame.addTo("right", rightPanel);

        let exported = runtime.frame.toConfig();

        expect(runtime.frame.getChildrenInRole("left")[0]).toBeInstanceOf(ProjectPanel);
        expect(runtime.frame.getChildrenInRole("center")[0]).toBeInstanceOf(ExternalPluginHost);
        expect(runtime.frame.getRuntimePluginId()).toBe("RootFrame");
        expect(exported).toMatchObject({
            name: "layout-section-env",
            title: "Layout Section Env",
            mountSelector: "#app2",
            theme: {
                templatePack: "studio"
            },
            platform: jsonObject.platform,
            plugins: jsonObject.plugins
        });
        expect(exported.theme).not.toHaveProperty("templates");
        expect(exported).not.toHaveProperty("children");
        expect(exported).not.toHaveProperty("runtime");
        expect(exported).not.toHaveProperty("roleOverrides");
        expect(exported.layout.runtime).toEqual(jsonObject.layout.runtime);
        expect(exported.layout.roleOverrides).toEqual(jsonObject.layout.roleOverrides);
        expect(exported.layout.children).toHaveLength(3);
        expect(exported.layout.children[0]).toMatchObject({
            component: "ProjectPanel",
            role: "left",
            runtime: {
                pluginId: "LeftPanel",
                instanceId: "leftPanel",
                room: "workspace.left"
            }
        });
        expect(exported.layout.children[1]).toMatchObject({
            component: "ExternalPluginHost",
            role: "center",
            runtime: {
                pluginId: "ReactEditorHost",
                instanceId: "reactEditorHost",
                room: "workspace.react.editor.host"
            },
            state: {
                target: {
                    pluginId: "ReactEditor",
                    instanceId: "reactEditor"
                }
            }
        });
        expect(exported.layout.children[2]).toMatchObject({
            component: "ProjectPanel",
            role: "right"
        });
        expect(jsonObject.layout.children).toHaveLength(2);
    });

    it("builds nested split pane trees through runtime layout config", () => {
        let jsonObject = {
            name: "split-layout-env",
            title: "Split Layout Env",
            mountSelector: "#app2",
            theme: {
                templatePack: "studio"
            },
            platform: {
                builtinDocumentWorkbench: {
                    enabled: false
                }
            },
            plugins: {
                catalog: [],
                assembly: []
            },
            layout: {
                children: [{
                    component: "SplitPane",
                    role: "center",
                    runtime: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "workspaceSplit",
                        room: "workspace.layout"
                    },
                    state: {
                        panes: [{
                            id: "start",
                            sizePx: 520
                        }, {
                            id: "end"
                        }]
                    },
                    children: [{
                        component: "TabbedPane",
                        role: "pane:start",
                        runtime: {
                            pluginId: "WorkspaceTabs",
                            instanceId: "workspaceTabs",
                            room: "workspace.tabs"
                        }
                    }, {
                        component: "SplitPane",
                        role: "pane:end",
                        runtime: {
                            pluginId: "InspectorSplit",
                            instanceId: "inspectorSplit",
                            room: "workspace.inspector.layout"
                        },
                        state: {
                            orientation: "vertical",
                            panes: [{
                                id: "start",
                                sizePx: 260
                            }, {
                                id: "end"
                            }]
                        },
                        children: [{
                            component: "ProjectPanel",
                            role: "pane:start",
                            runtime: {
                                pluginId: "InspectorTop",
                                instanceId: "inspectorTop",
                                room: "workspace.inspector.top"
                            }
                        }, {
                            component: "ExternalPluginHost",
                            role: "pane:end",
                            runtime: {
                                pluginId: "InspectorPluginHost",
                                instanceId: "inspectorPluginHost",
                                room: "workspace.inspector.plugin.host"
                            },
                            state: {
                                target: {
                                    pluginId: "InspectorPlugin",
                                    instanceId: "inspectorPlugin"
                                }
                            }
                        }]
                    }]
                }]
            }
        };
        let bootstrap = new PlatformBootstrap({
            componentFactory: new ComponentFactory({
                ProjectPanel: ProjectPanel
            }),
            queueTransportFactory() {
                return createNoopQueueTransport();
            },
            assetLoader: createNoopAssetLoader()
        });
        let runtime = bootstrap.bootstrap(new RuntimeConfig({
            jsonObject: jsonObject
        }));
        let rootSplit = runtime.frame.getChildrenInRole("center")[0];
        let nestedSplit = rootSplit.getEndComponents()[0];
        let inspectorHost = nestedSplit.getEndComponents()[0];
        let rootSplitParticipant = runtime.bus.getPluginInstanceResolver().resolve({
            pluginId: "WorkspaceSplit",
            instanceId: "workspaceSplit"
        });
        let nestedSplitParticipant = runtime.bus.getPluginInstanceResolver().resolve({
            pluginId: "InspectorSplit",
            instanceId: "inspectorSplit"
        });
        let exported = runtime.frame.toConfig();

        expect(rootSplit).toBeInstanceOf(SplitPane);
        expect(rootSplit.getPrimarySizePx()).toBe(520);
        expect(rootSplit.getStartComponents()[0]).toBeInstanceOf(TabbedPane);
        expect(nestedSplit).toBeInstanceOf(SplitPane);
        expect(nestedSplit.getOrientation()).toBe("vertical");
        expect(nestedSplit.getPrimarySizePx()).toBe(260);
        expect(nestedSplit.getStartComponents()[0]).toBeInstanceOf(ProjectPanel);
        expect(inspectorHost).toBeInstanceOf(ExternalPluginHost);
        expect(rootSplitParticipant.getComponent().getId()).toBe(rootSplit.getId());
        expect(nestedSplitParticipant.getComponent().getId()).toBe(nestedSplit.getId());
        expect(exported).not.toHaveProperty("children");
        expect(exported.layout.children).toHaveLength(1);
        expect(exported.layout.children[0]).toMatchObject({
            component: "SplitPane",
            role: "center",
            runtime: {
                pluginId: "WorkspaceSplit",
                instanceId: "workspaceSplit",
                room: "workspace.layout"
            },
            state: {
                panes: [{
                    id: "start",
                    sizePx: 520
                }, {
                    id: "end"
                }]
            },
            children: [{
                component: "TabbedPane",
                role: "pane:start",
                runtime: {
                    pluginId: "WorkspaceTabs",
                    instanceId: "workspaceTabs",
                    room: "workspace.tabs"
                }
            }, {
                component: "SplitPane",
                role: "pane:end",
                runtime: {
                    pluginId: "InspectorSplit",
                    instanceId: "inspectorSplit",
                    room: "workspace.inspector.layout"
                },
                state: {
                    orientation: "vertical",
                    panes: [{
                        id: "start",
                        sizePx: 260
                    }, {
                        id: "end"
                    }]
                },
                children: [{
                    component: "ProjectPanel",
                    role: "pane:start",
                    runtime: {
                        pluginId: "InspectorTop",
                        instanceId: "inspectorTop",
                        room: "workspace.inspector.top"
                    }
                }, {
                    component: "ExternalPluginHost",
                    role: "pane:end",
                    runtime: {
                        pluginId: "InspectorPluginHost",
                        instanceId: "inspectorPluginHost",
                        room: "workspace.inspector.plugin.host"
                    },
                    state: {
                        target: {
                            pluginId: "InspectorPlugin",
                            instanceId: "inspectorPlugin"
                        }
                    }
                }]
            }]
        });
    });

    it("builds an alternate product shell from layout config without a menu bar", () => {
        let jsonObject = {
            name: "alternate-shell-env",
            title: "Alternate Shell Env",
            mountSelector: "#app2",
            theme: {
                templatePack: "studio"
            },
            platform: {
                builtinDocumentWorkbench: {
                    enabled: false
                }
            },
            plugins: {
                catalog: [],
                assembly: []
            },
            layout: {
                runtime: {
                    pluginId: "AltRootFrame",
                    instanceId: "altRootFrame",
                    room: "alt.frame"
                },
                children: [{
                    component: "SplitPane",
                    role: "center",
                    runtime: {
                        pluginId: "AltWorkspaceSplit",
                        instanceId: "altWorkspaceSplit",
                        room: "alt.workspace.layout"
                    },
                    state: {
                        panes: [{
                            id: "preview",
                            sizePx: 880,
                            minSizePx: 240
                        }, {
                            id: "inspector",
                            minSizePx: 160
                        }]
                    },
                    children: [{
                        component: "TabbedPane",
                        role: "pane:preview",
                        runtime: {
                            pluginId: "PreviewTabs",
                            instanceId: "previewTabs",
                            room: "alt.preview.tabs"
                        },
                        state: {
                            activeContextId: "page",
                            contexts: [{
                                contextId: "page",
                                title: "Page"
                            }, {
                                contextId: "data",
                                title: "Data"
                            }]
                        }
                    }, {
                        component: "Palettes",
                        role: "pane:inspector",
                        runtime: {
                            pluginId: "InspectorPalettes",
                            instanceId: "inspectorPalettes",
                            room: "alt.inspector.panels"
                        },
                        state: {
                            position: "right",
                            slots: [{
                                id: "selection",
                                target: {
                                    pluginId: "SelectionInspector",
                                    instanceId: "selectionInspector"
                                }
                            }]
                        }
                    }]
                }, {
                    component: "TabbedPane",
                    role: "bottom",
                    runtime: {
                        pluginId: "FooterTabs",
                        instanceId: "footerTabs",
                        room: "alt.footer.tabs"
                    },
                    state: {
                        activeContextId: "log",
                        contexts: [{
                            contextId: "log",
                            title: "Log"
                        }]
                    }
                }]
            }
        };
        let bootstrap = new PlatformBootstrap({
            queueTransportFactory() {
                return createNoopQueueTransport();
            },
            assetLoader: createNoopAssetLoader()
        });
        let runtime = bootstrap.bootstrap(new RuntimeConfig({
            jsonObject: jsonObject
        }));
        let rootSplit = runtime.frame.getChildByRuntimeTarget({
            pluginId: "AltWorkspaceSplit",
            instanceId: "altWorkspaceSplit"
        }, "center");
        let previewTabs = rootSplit.getChildByRuntimeTarget({
            pluginId: "PreviewTabs",
            instanceId: "previewTabs"
        }, "preview");
        let inspectorPalettes = rootSplit.getChildByRuntimeTarget({
            pluginId: "InspectorPalettes",
            instanceId: "inspectorPalettes"
        }, "inspector");
        let footerTabs = runtime.frame.getChildByRuntimeTarget({
            pluginId: "FooterTabs",
            instanceId: "footerTabs"
        }, "bottom");
        let exported = runtime.frame.toConfig();
        let exportedComponents = collectComponentNodes(exported).map((node) => node.component);
        let debugApi = createRuntimeDebugApi(() => runtime);
        let componentTreeRows = debugApi.getComponentTreeRows();
        let roomRows = Object.fromEntries(debugApi.getRoomMapRows().map((row) => [row.roomKey, row]));

        expect(rootSplit).toBeInstanceOf(SplitPane);
        expect(rootSplit.getPaneIds()).toEqual(["preview", "inspector"]);
        expect(previewTabs).toBeInstanceOf(TabbedPane);
        expect(previewTabs.getActiveContextId()).toBe("page");
        expect(previewTabs.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["page", "data"]);
        expect(inspectorPalettes).toBeInstanceOf(Palettes);
        expect(inspectorPalettes.getSlotDescriptors().map((descriptor) => descriptor.id)).toEqual(["selection"]);
        expect(footerTabs).toBeInstanceOf(TabbedPane);
        expect(footerTabs.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["log"]);
        expect(runtime.frame.getChildrenInRole("top")).toEqual([]);
        expect(runtime.bus.getPluginInstanceResolver().resolve({
            pluginId: "AltRootFrame",
            instanceId: "altRootFrame"
        }).getComponent()).toBe(runtime.frame);
        expect(runtime.bus.getPluginInstanceResolver().resolve({
            pluginId: "PreviewTabs",
            instanceId: "previewTabs"
        }).getComponent()).toBe(previewTabs);
        expect(runtime.bus.getPluginInstanceResolver().resolve({
            pluginId: "InspectorPalettes",
            instanceId: "inspectorPalettes"
        }).getComponent()).toBe(inspectorPalettes);
        expect(componentTreeRows.map((row) => row.configName)).not.toContain("MenuBar");
        expect(componentTreeRows).toEqual(expect.arrayContaining([
            expect.objectContaining({
                path: "frame",
                configName: "Frame",
                pluginId: "AltRootFrame",
                instanceId: "altRootFrame",
                room: "alt.frame"
            }),
            expect.objectContaining({
                path: "frame/center[0]",
                configName: "SplitPane",
                pluginId: "AltWorkspaceSplit",
                instanceId: "altWorkspaceSplit",
                room: "alt.workspace.layout"
            }),
            expect.objectContaining({
                path: "frame/center[0]/pane:preview[0]",
                configName: "TabbedPane",
                pluginId: "PreviewTabs",
                instanceId: "previewTabs",
                room: "alt.preview.tabs"
            }),
            expect.objectContaining({
                path: "frame/center[0]/pane:inspector[0]",
                configName: "Palettes",
                pluginId: "InspectorPalettes",
                instanceId: "inspectorPalettes",
                room: "alt.inspector.panels"
            }),
            expect.objectContaining({
                path: "frame/center[0]/pane:inspector[0]/default[0]",
                configName: "Slot"
            }),
            expect.objectContaining({
                path: "frame/bottom[0]",
                configName: "TabbedPane",
                pluginId: "FooterTabs",
                instanceId: "footerTabs",
                room: "alt.footer.tabs"
            })
        ]));
        expect(exportedComponents).not.toContain("MenuBar");
        expect(exported).not.toHaveProperty("children");
        expect(exported).not.toHaveProperty("runtime");
        expect(exported.layout.children).toHaveLength(2);
        expect(exported.layout.children[0]).toMatchObject({
            component: "SplitPane",
            role: "center",
            runtime: {
                pluginId: "AltWorkspaceSplit",
                instanceId: "altWorkspaceSplit",
                room: "alt.workspace.layout"
            },
            children: [{
                component: "TabbedPane",
                role: "pane:preview",
                runtime: {
                    pluginId: "PreviewTabs",
                    instanceId: "previewTabs",
                    room: "alt.preview.tabs"
                }
            }, {
                component: "Palettes",
                role: "pane:inspector",
                runtime: {
                    pluginId: "InspectorPalettes",
                    instanceId: "inspectorPalettes",
                    room: "alt.inspector.panels"
                }
            }]
        });
        expect(exported.layout.children[1]).toMatchObject({
            component: "TabbedPane",
            role: "bottom",
            runtime: {
                pluginId: "FooterTabs",
                instanceId: "footerTabs",
                room: "alt.footer.tabs"
            }
        });
        expect(roomRows["alt.preview.tabs"]).toMatchObject({
            components: 1
        });
        expect(roomRows["alt.inspector.panels"]).toMatchObject({
            components: 1
        });
        expect(roomRows["alt.footer.tabs"]).toMatchObject({
            components: 1
        });
    });

    it("keeps nested split pane room commands scoped to their branch owners", () => {
        let jsonObject = {
            name: "split-room-routing-env",
            theme: {
                templatePack: "studio"
            },
            plugins: {
                catalog: [],
                assembly: []
            },
            layout: {
                children: [{
                    component: "SplitPane",
                    role: "center",
                    runtime: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "workspaceSplit",
                        room: "workspace.layout"
                    },
                    children: [{
                        component: "ProjectPanel",
                        role: "start",
                        runtime: {
                            pluginId: "PropertyPanel",
                            instanceId: "leftPropertyPanel",
                            room: "workspace.left.properties"
                        }
                    }, {
                        component: "ProjectPanel",
                        role: "end",
                        runtime: {
                            pluginId: "PropertyPanel",
                            instanceId: "rightPropertyPanel",
                            room: "workspace.right.properties"
                        }
                    }]
                }]
            }
        };
        let componentFactory = new ComponentFactory({
            ProjectPanel: ProjectPanel
        });
        let participantFactory = new ComponentTransportParticipantFactory({
            ProjectPanel: ProjectPanelTransportAdapter
        });
        let bootstrap = new PlatformBootstrap({
            componentFactory: componentFactory,
            componentTransportParticipantFactory: participantFactory,
            queueTransportFactory() {
                return createNoopQueueTransport();
            },
            assetLoader: createNoopAssetLoader()
        });
        let runtime = bootstrap.bootstrap(new RuntimeConfig({
            jsonObject: jsonObject
        }));
        let rootSplit = runtime.frame.getChildrenInRole("center")[0];
        let leftPanel = rootSplit.getStartComponents()[0];
        let rightPanel = rootSplit.getEndComponents()[0];
        let router = runtime.bus.getMessageRouter();

        expect(leftPanel).toBeInstanceOf(ProjectPanel);
        expect(rightPanel).toBeInstanceOf(ProjectPanel);
        expect(runtime.bus.getPluginInstanceResolver().resolveAllByPluginId("PropertyPanel")).toHaveLength(2);
        expect(runtime.bus.getPluginDefinitionRegistry().getDefinition({
            pluginId: "PropertyPanel",
            instanceId: "leftPropertyPanel"
        })).toMatchObject({
            transport: {
                accept: {
                    PROJECT_PANEL_REFRESH: {
                        family: "command",
                        room: "workspace.left.properties"
                    }
                }
            }
        });
        expect(runtime.bus.getPluginDefinitionRegistry().getDefinition({
            pluginId: "PropertyPanel",
            instanceId: "rightPropertyPanel"
        })).toMatchObject({
            transport: {
                accept: {
                    PROJECT_PANEL_REFRESH: {
                        family: "command",
                        room: "workspace.right.properties"
                    }
                }
            }
        });

        router.dispatch({
            name: "PROJECT_PANEL_REFRESH",
            family: "command",
            room: "workspace.left.properties",
            payload: {
                source: "left"
            }
        });

        expect(leftPanel.lastRefreshPayload).toEqual({
            source: "left"
        });
        expect(rightPanel.lastRefreshPayload).toBeUndefined();

        router.dispatch({
            name: "PROJECT_PANEL_REFRESH",
            family: "command",
            room: "workspace.right.properties",
            payload: {
                source: "right"
            }
        });

        expect(leftPanel.lastRefreshPayload).toEqual({
            source: "left"
        });
        expect(rightPanel.lastRefreshPayload).toEqual({
            source: "right"
        });
        expect(router.getRouteDiagnostics({
            name: "PROJECT_PANEL_REFRESH",
            family: "command",
            room: "workspace.left.properties"
        })).toMatchObject({
            routeFound: true,
            routeType: "owner",
            owner: {
                pluginId: "PropertyPanel",
                instanceId: "leftPropertyPanel"
            },
            selected: {
                roomKey: "workspace.left.properties",
                fallback: false
            }
        });
        expect(() => router.dispatch({
            name: "PROJECT_PANEL_REFRESH",
            family: "command",
            room: "workspace.properties",
            payload: {
                source: "parent"
            }
        })).toThrow("Messages with the name PROJECT_PANEL_REFRESH in family command and room workspace.properties is not registered!");
        expect(rightPanel.lastRefreshPayload).toEqual({
            source: "right"
        });
    });

    it("keeps nested split pane branch facts scoped away from sibling subscribers", () => {
        let jsonObject = {
            name: "split-branch-fanout-env",
            theme: {
                templatePack: "studio"
            },
            plugins: {
                catalog: [],
                assembly: []
            },
            layout: {
                children: [{
                    component: "SplitPane",
                    role: "center",
                    runtime: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "workspaceSplit",
                        room: "workspace.layout"
                    },
                    children: [{
                        component: "ProjectPanel",
                        role: "start",
                        runtime: {
                            pluginId: "PropertyPanel",
                            instanceId: "leftPropertyPanel",
                            room: "workspace.left.properties"
                        }
                    }, {
                        component: "ProjectPanel",
                        role: "end",
                        runtime: {
                            pluginId: "PropertyPanel",
                            instanceId: "rightPropertyPanel",
                            room: "workspace.right.properties"
                        }
                    }]
                }]
            }
        };
        let bootstrap = new PlatformBootstrap({
            componentFactory: new ComponentFactory({
                ProjectPanel: ProjectPanel
            }),
            componentTransportParticipantFactory: new ComponentTransportParticipantFactory({
                ProjectPanel: ProjectPanelTransportAdapter
            }),
            queueTransportFactory() {
                return createNoopQueueTransport();
            },
            assetLoader: createNoopAssetLoader()
        });
        let runtime = bootstrap.bootstrap(new RuntimeConfig({
            jsonObject: jsonObject
        }));
        let rootSplit = runtime.frame.getChildrenInRole("center")[0];
        let leftPanel = rootSplit.getStartComponents()[0];
        let rightPanel = rootSplit.getEndComponents()[0];
        let router = runtime.bus.getMessageRouter();

        router.dispatch({
            name: "PROJECT_PANEL_CHANGED",
            family: "fact",
            room: "workspace.left.properties.field",
            payload: {
                source: "left"
            }
        });

        expect(leftPanel.lastChangedPayload).toEqual({
            source: "left"
        });
        expect(rightPanel.lastChangedPayload).toBeUndefined();

        router.dispatch({
            name: "PROJECT_PANEL_CHANGED",
            family: "fact",
            room: "workspace.right.properties.field",
            payload: {
                source: "right"
            }
        });

        expect(leftPanel.lastChangedPayload).toEqual({
            source: "left"
        });
        expect(rightPanel.lastChangedPayload).toEqual({
            source: "right"
        });
        expect(router.getRouteDiagnostics({
            name: "PROJECT_PANEL_CHANGED",
            family: "fact",
            room: "workspace.left.properties.field"
        })).toMatchObject({
            routeFound: true,
            routeType: "fan-out",
            selected: {
                roomKey: "workspace.left.properties",
                roomFallback: true
            },
            delivery: {
                subscriberCount: 1,
                routes: [{
                    scope: "branch",
                    roomKey: "workspace.left.properties",
                    subscriberCount: 1,
                    subscribers: [{
                        pluginId: "PropertyPanel",
                        instanceId: "leftPropertyPanel"
                    }]
                }]
            }
        });
    });

    it("exposes nested split pane routes through runtime debug health", () => {
        let jsonObject = {
            name: "split-routing-health-env",
            theme: {
                templatePack: "studio"
            },
            plugins: {
                catalog: [],
                assembly: []
            },
            layout: {
                children: [{
                    component: "SplitPane",
                    role: "center",
                    runtime: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "workspaceSplit",
                        room: "workspace.layout"
                    },
                    children: [{
                        component: "ProjectPanel",
                        role: "start",
                        runtime: {
                            pluginId: "PropertyPanel",
                            instanceId: "leftPropertyPanel",
                            room: "workspace.left.properties"
                        }
                    }, {
                        component: "ProjectPanel",
                        role: "end",
                        runtime: {
                            pluginId: "PropertyPanel",
                            instanceId: "rightPropertyPanel",
                            room: "workspace.right.properties"
                        }
                    }]
                }]
            }
        };
        let bootstrap = new PlatformBootstrap({
            componentFactory: new ComponentFactory({
                ProjectPanel: ProjectPanel
            }),
            componentTransportParticipantFactory: new ComponentTransportParticipantFactory({
                ProjectPanel: ProjectPanelTransportAdapter
            }),
            queueTransportFactory() {
                return createNoopQueueTransport();
            },
            assetLoader: createNoopAssetLoader()
        });
        let runtime = bootstrap.bootstrap(new RuntimeConfig({
            jsonObject: jsonObject
        }));
        let api = createRuntimeDebugApi(() => runtime);
        let routeTable = api.getRouteTableDiagnostics();
        let roomMap = api.getRoomMap();
        let roomMapRows = api.getRoomMapRows();
        let health = api.getHealth();
        let findRoute = (name, family, room) => routeTable.routes.find((route) => route.name === name
            && route.family === family
            && route.room === room);
        let roomsByKey = Object.fromEntries(roomMap.rooms.map((room) => [room.roomKey, room]));
        let roomRowsByKey = Object.fromEntries(roomMapRows.map((row) => [row.roomKey, row]));
        let leftCommandRoute = findRoute("PROJECT_PANEL_REFRESH", "command", "workspace.left.properties");
        let rightCommandRoute = findRoute("PROJECT_PANEL_REFRESH", "command", "workspace.right.properties");
        let leftFactRoute = findRoute("PROJECT_PANEL_CHANGED", "fact", "workspace.left.properties");
        let rightFactRoute = findRoute("PROJECT_PANEL_CHANGED", "fact", "workspace.right.properties");

        expect(leftCommandRoute).toMatchObject({
            routeType: "owner",
            owner: {
                pluginId: "PropertyPanel",
                instanceId: "leftPropertyPanel"
            }
        });
        expect(rightCommandRoute).toMatchObject({
            routeType: "owner",
            owner: {
                pluginId: "PropertyPanel",
                instanceId: "rightPropertyPanel"
            }
        });
        expect(leftFactRoute).toMatchObject({
            routeType: "fan-out",
            publisher: {
                pluginId: "PropertyPanel",
                instanceId: "leftPropertyPanel"
            },
            subscriptions: [{
                scope: "branch",
                roomKey: "workspace.left.properties",
                subscriberCount: 1,
                subscribers: [{
                    pluginId: "PropertyPanel",
                    instanceId: "leftPropertyPanel"
                }]
            }]
        });
        expect(rightFactRoute).toMatchObject({
            routeType: "fan-out",
            publisher: {
                pluginId: "PropertyPanel",
                instanceId: "rightPropertyPanel"
            },
            subscriptions: [{
                scope: "branch",
                roomKey: "workspace.right.properties",
                subscriberCount: 1,
                subscribers: [{
                    pluginId: "PropertyPanel",
                    instanceId: "rightPropertyPanel"
                }]
            }]
        });
        expect(health).toMatchObject({
            healthy: true,
            checks: {
                routing: {
                    healthy: true
                }
            },
            summary: {
                routingIssues: 0,
                routingErrors: 0,
                subscriptionRouteCount: expect.any(Number),
                subscriptionSubscriberCount: expect.any(Number)
            }
        });
        expect(health.summary.subscriptionRouteCount).toBeGreaterThanOrEqual(2);
        expect(health.summary.subscriptionSubscriberCount).toBeGreaterThanOrEqual(2);
        expect(roomMap).toMatchObject({
            routeCount: routeTable.routeCount,
            subscriptionRouteCount: routeTable.subscriptionRouteCount,
            subscriberCount: routeTable.subscriptionSubscriberCount
        });
        expect(roomRowsByKey["workspace.left.properties"]).toMatchObject({
            components: 1,
            routes: 2,
            ownerRoutes: 1,
            fanOutRoutes: 1,
            subscriptions: 1,
            subscribers: 1,
            broadSubscriptions: 1,
            branchSubscriptions: 1,
            globalSubscriptions: 0
        });
        expect(roomsByKey["workspace.left.properties"]).toMatchObject({
            componentCount: 1,
            routeCount: 2,
            subscriptionRouteCount: 1,
            subscriberCount: 1,
            broadSubscriptionCount: 1,
            components: [expect.objectContaining({
                component: "ProjectPanel",
                pluginId: "PropertyPanel",
                instanceId: "leftPropertyPanel",
                room: "workspace.left.properties"
            })],
            routes: expect.arrayContaining([expect.objectContaining({
                name: "PROJECT_PANEL_REFRESH",
                routeType: "owner",
                owner: {
                    pluginId: "PropertyPanel",
                    instanceId: "leftPropertyPanel"
                }
            }), expect.objectContaining({
                name: "PROJECT_PANEL_CHANGED",
                routeType: "fan-out",
                publisher: {
                    pluginId: "PropertyPanel",
                    instanceId: "leftPropertyPanel"
                }
            })]),
            subscriptions: expect.arrayContaining([expect.objectContaining({
                name: "PROJECT_PANEL_CHANGED",
                scope: "branch",
                subscriberCount: 1
            })])
        });
        expect(roomsByKey["workspace.right.properties"]).toMatchObject({
            componentCount: 1,
            routeCount: 2,
            subscriptionRouteCount: 1,
            subscriberCount: 1,
            broadSubscriptionCount: 1,
            components: [expect.objectContaining({
                component: "ProjectPanel",
                pluginId: "PropertyPanel",
                instanceId: "rightPropertyPanel",
                room: "workspace.right.properties"
            })]
        });
    });

    it("records and replays nested split pane owner commands with canonical room targets", async () => {
        let logKey = "__SPLIT_ROOM_REPLAY_LOG__";
        let jsonObject = {
            name: "split-room-replay-env",
            theme: {
                templatePack: "studio"
            },
            plugins: {
                catalog: [],
                assembly: []
            },
            automation: {
                recordReplay: {
                    recorder: {
                        enabled: true,
                        mode: "macro-record",
                        allow: ["PROJECT_PANEL_REFRESH"],
                        logKey: logKey
                    },
                    replay: {
                        allow: ["PROJECT_PANEL_REFRESH"],
                        delayMs: 0
                    }
                }
            },
            layout: {
                children: [{
                    component: "SplitPane",
                    role: "center",
                    runtime: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "workspaceSplit",
                        room: "workspace.layout"
                    },
                    children: [{
                        component: "ProjectPanel",
                        role: "start",
                        runtime: {
                            pluginId: "PropertyPanel",
                            instanceId: "leftPropertyPanel",
                            room: "workspace.left.properties"
                        }
                    }, {
                        component: "ProjectPanel",
                        role: "end",
                        runtime: {
                            pluginId: "PropertyPanel",
                            instanceId: "rightPropertyPanel",
                            room: "workspace.right.properties"
                        }
                    }]
                }]
            }
        };
        let bootstrap = new PlatformBootstrap({
            componentFactory: new ComponentFactory({
                ProjectPanel: ProjectPanel
            }),
            componentTransportParticipantFactory: new ComponentTransportParticipantFactory({
                ProjectPanel: ProjectPanelTransportAdapter
            }),
            queueTransportFactory() {
                return createSynchronousQueueTransport();
            },
            assetLoader: createNoopAssetLoader()
        });
        let runtime = bootstrap.bootstrap(new RuntimeConfig({
            jsonObject: jsonObject
        }));
        let rootSplit = runtime.frame.getChildrenInRole("center")[0];
        let leftPanel = rootSplit.getStartComponents()[0];
        let rightPanel = rootSplit.getEndComponents()[0];

        runtime.bus.getSender().sendMessage({
            head: "job",
            body: {
                name: "PROJECT_PANEL_REFRESH",
                family: "command",
                room: "workspace.left.properties",
                meta: {
                    target: {
                        pluginId: "PropertyPanel",
                        instanceId: "leftPropertyPanel"
                    },
                    source: "recorded-left"
                }
            }
        });

        let records = runtime.bus.getRecordReplayLog(logKey);

        expect(leftPanel.lastRefreshPayload).toMatchObject({
            target: {
                pluginId: "PropertyPanel",
                instanceId: "leftPropertyPanel"
            },
            source: "recorded-left"
        });
        expect(rightPanel.lastRefreshPayload).toBeUndefined();
        expect(records).toHaveLength(1);
        expect(records[0]).toMatchObject({
            phase: "send",
            normalizedName: "PROJECT_PANEL_REFRESH",
            family: "command",
            room: "workspace.left.properties",
            recordable: true,
            replayable: true,
            raw: {
                head: "job",
                body: {
                    name: "PROJECT_PANEL_REFRESH",
                    family: "command",
                    room: "workspace.left.properties",
                    meta: {
                        target: {
                            pluginId: "PropertyPanel",
                            instanceId: "leftPropertyPanel"
                        }
                    }
                }
            }
        });

        leftPanel.lastRefreshPayload = undefined;
        rightPanel.lastRefreshPayload = undefined;
        runtime.bus.setRecorderConfig(null);

        let preflight = createBusReplayPreflight(runtime.bus, records);
        let replay = await replayBusRecords(runtime.bus, records);

        expect(preflight).toMatchObject({
            ok: true,
            replayableCount: 1,
            missingHandlers: [],
            routeDiagnostics: [{
                normalizedName: "PROJECT_PANEL_REFRESH",
                family: "command",
                room: "workspace.left.properties",
                route: {
                    routeFound: true,
                    routeType: "owner",
                    owner: {
                        pluginId: "PropertyPanel",
                        instanceId: "leftPropertyPanel"
                    }
                }
            }]
        });
        expect(replay).toMatchObject({
            ok: true,
            replayedCount: 1,
            replayedNames: ["PROJECT_PANEL_REFRESH"]
        });
        expect(leftPanel.lastRefreshPayload).toMatchObject({
            target: {
                pluginId: "PropertyPanel",
                instanceId: "leftPropertyPanel"
            },
            source: "recorded-left"
        });
        expect(rightPanel.lastRefreshPayload).toBeUndefined();
    });

    it("records and replays dynamic split pane topology within the targeted room branch", async () => {
        let logKey = "__SPLIT_TOPOLOGY_REPLAY_LOG__";
        let jsonObject = {
            name: "split-topology-replay-env",
            theme: {
                templatePack: "studio"
            },
            plugins: {
                catalog: [],
                assembly: []
            },
            automation: {
                recordReplay: {
                    recorder: {
                        enabled: true,
                        mode: "macro-record",
                        allow: [
                            SPLIT_PANE_INSERT_PANE,
                            SPLIT_PANE_REMOVE_PANE
                        ],
                        allowRooms: ["workspace.left"],
                        logKey: logKey
                    },
                    replay: {
                        allow: [
                            SPLIT_PANE_INSERT_PANE,
                            SPLIT_PANE_REMOVE_PANE
                        ],
                        allowRooms: ["workspace.left"],
                        delayMs: 0
                    }
                }
            },
            layout: {
                children: [{
                    component: "SplitPane",
                    role: "center",
                    runtime: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "leftSplit",
                        room: "workspace.left.layout"
                    },
                    state: {
                        panes: [{
                            id: "start",
                            sizePx: 420
                        }, {
                            id: "end"
                        }]
                    }
                }, {
                    component: "SplitPane",
                    role: "right",
                    runtime: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "rightSplit",
                        room: "workspace.right.layout"
                    },
                    state: {
                        panes: [{
                            id: "start",
                            sizePx: 260
                        }, {
                            id: "end"
                        }]
                    }
                }]
            }
        };
        let bootstrap = new PlatformBootstrap({
            queueTransportFactory() {
                return createSynchronousQueueTransport();
            },
            assetLoader: createNoopAssetLoader()
        });
        let runtime = bootstrap.bootstrap(new RuntimeConfig({
            jsonObject: jsonObject
        }));
        let leftParticipant = runtime.bus.getPluginInstanceResolver().resolve({
            pluginId: "WorkspaceSplit",
            instanceId: "leftSplit"
        });
        let rightParticipant = runtime.bus.getPluginInstanceResolver().resolve({
            pluginId: "WorkspaceSplit",
            instanceId: "rightSplit"
        });
        let leftSplit = leftParticipant.getComponent();
        let rightSplit = rightParticipant.getComponent();

        expect(leftSplit.getPaneIds()).toEqual(["start", "end"]);
        expect(rightSplit.getPaneIds()).toEqual(["start", "end"]);
        expect(runtime.bus.getMessageRouter().getRouteDiagnostics({
            name: SPLIT_PANE_INSERT_PANE,
            family: "command",
            room: "workspace.left.layout",
            meta: {
                target: {
                    pluginId: "WorkspaceSplit",
                    instanceId: "leftSplit"
                }
            }
        })).toMatchObject({
            routeFound: true,
            routeType: "owner",
            owner: {
                pluginId: "WorkspaceSplit",
                instanceId: "leftSplit"
            }
        });

        expect(leftSplit.requestInsertPane("preview", 1, {
            sizePx: 300,
            minSizePx: 140
        })).toBe(true);
        expect(rightSplit.requestInsertPane("details", 1, {
            sizePx: 180,
            minSizePx: 120
        })).toBe(true);
        expect(leftSplit.requestRemovePane("preview")).toBe(true);

        let records = runtime.bus.getRecordReplayLog(logKey);

        expect(leftSplit.getPaneIds()).toEqual(["start", "end"]);
        expect(rightSplit.getPaneIds()).toEqual(["start", "details", "end"]);
        expect(records.map((record) => record.normalizedName)).toEqual([
            SPLIT_PANE_INSERT_PANE,
            SPLIT_PANE_REMOVE_PANE
        ]);
        expect(records[0]).toMatchObject({
            normalizedName: SPLIT_PANE_INSERT_PANE,
            family: "command",
            room: "workspace.left.layout",
            recordable: true,
            replayable: true,
            raw: {
                body: {
                    meta: {
                        target: {
                            pluginId: "WorkspaceSplit",
                            instanceId: "leftSplit"
                        },
                        pane: {
                            id: "preview",
                            sizePx: 300,
                            minSizePx: 140
                        },
                        index: 1
                    }
                }
            }
        });
        expect(records[1]).toMatchObject({
            normalizedName: SPLIT_PANE_REMOVE_PANE,
            room: "workspace.left.layout",
            raw: {
                body: {
                    meta: {
                        target: {
                            pluginId: "WorkspaceSplit",
                            instanceId: "leftSplit"
                        },
                        paneId: "preview"
                    }
                }
            }
        });

        runtime.bus.setRecorderConfig(null);

        let insertPreflight = createBusReplayPreflight(runtime.bus, [records[0]]);
        let insertReplay = await replayBusRecords(runtime.bus, [records[0]]);

        expect(insertPreflight).toMatchObject({
            ok: true,
            replayableCount: 1,
            routeDiagnostics: [{
                normalizedName: SPLIT_PANE_INSERT_PANE,
                room: "workspace.left.layout",
                route: {
                    routeFound: true,
                    routeType: "owner",
                    owner: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "leftSplit"
                    }
                }
            }]
        });
        expect(insertReplay).toMatchObject({
            ok: true,
            replayedCount: 1,
            replayedNames: [SPLIT_PANE_INSERT_PANE]
        });
        expect(leftSplit.getPaneIds()).toEqual(["start", "preview", "end"]);
        expect(rightSplit.getPaneIds()).toEqual(["start", "details", "end"]);

        let removeReplay = await replayBusRecords(runtime.bus, [records[1]]);

        expect(removeReplay).toMatchObject({
            ok: true,
            replayedCount: 1,
            replayedNames: [SPLIT_PANE_REMOVE_PANE]
        });
        expect(leftSplit.getPaneIds()).toEqual(["start", "end"]);
        expect(rightSplit.getPaneIds()).toEqual(["start", "details", "end"]);

        let exported = runtime.frame.toConfig();

        expect(exported).not.toHaveProperty("children");
        expect(exported.layout.children).toHaveLength(2);
        expect(exported.layout.children[0]).toMatchObject({
            component: "SplitPane",
            role: "center",
            runtime: {
                pluginId: "WorkspaceSplit",
                instanceId: "leftSplit",
                room: "workspace.left.layout"
            },
            state: {
                panes: [{
                    id: "start",
                    sizePx: 420
                }, {
                    id: "end"
                }]
            }
        });
        expect(exported.layout.children[1]).toMatchObject({
            component: "SplitPane",
            role: "right",
            runtime: {
                pluginId: "WorkspaceSplit",
                instanceId: "rightSplit",
                room: "workspace.right.layout"
            },
            state: {
                panes: [{
                    id: "start",
                    sizePx: 260
                }, {
                    id: "details",
                    sizePx: 180,
                    minSizePx: 120
                }, {
                    id: "end"
                }]
            }
        });
    });

    it("applies registered room-branch replay presets to nested split pane runtime flow", async () => {
        let logKey = "__SPLIT_PRESET_REPLAY_LOG__";
        let projectPreset = createReplayPresetFromConfig({
            id: "workspace-property-flow",
            macroRecordAllowlists: {
                default: ["PROJECT_PANEL_REFRESH"]
            },
            recorder: {
                allowFamilies: ["command"],
                allowRooms: ["workspace.left"]
            },
            replay: {
                allowRooms: ["workspace.left"],
                causalityPolicy: {
                    blockGraphWarnings: ["causality-cycle"]
                }
            }
        });
        let jsonObject = {
            name: "split-preset-replay-env",
            theme: {
                templatePack: "studio"
            },
            plugins: {
                catalog: [],
                assembly: []
            },
            automation: {
                recordReplay: {
                    presets: ["workspace-property-flow"],
                    recorder: {
                        enabled: true,
                        mode: "macro-record",
                        logKey: logKey
                    },
                    replay: {
                        delayMs: 0
                    }
                }
            },
            layout: {
                children: [{
                    component: "SplitPane",
                    role: "center",
                    runtime: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "workspaceSplit",
                        room: "workspace.layout"
                    },
                    children: [{
                        component: "ProjectPanel",
                        role: "start",
                        runtime: {
                            pluginId: "PropertyPanel",
                            instanceId: "leftPropertyPanel",
                            room: "workspace.left.properties"
                        }
                    }, {
                        component: "ProjectPanel",
                        role: "end",
                        runtime: {
                            pluginId: "PropertyPanel",
                            instanceId: "rightPropertyPanel",
                            room: "workspace.right.properties"
                        }
                    }]
                }]
            }
        };
        let bootstrap = new PlatformBootstrap({
            componentFactory: new ComponentFactory({
                ProjectPanel: ProjectPanel
            }),
            componentTransportParticipantFactory: new ComponentTransportParticipantFactory({
                ProjectPanel: ProjectPanelTransportAdapter
            }),
            replayPresetCatalog: new ReplayPresetCatalog({
                presets: [projectPreset]
            }),
            queueTransportFactory() {
                return createSynchronousQueueTransport();
            },
            assetLoader: createNoopAssetLoader()
        });
        let runtime = bootstrap.bootstrap(new RuntimeConfig({
            jsonObject: jsonObject
        }));
        let rootSplit = runtime.frame.getChildrenInRole("center")[0];
        let leftPanel = rootSplit.getStartComponents()[0];
        let rightPanel = rootSplit.getEndComponents()[0];

        expect(runtime.bus.getReplayContributionRegistry().getPolicyPacks().map((pack) => pack.id)).toEqual([
            "platform-ui",
            "runtime-plugin-definitions",
            "workspace-property-flow"
        ]);
        expect(runtime.bus.getRecorderConfig()).toMatchObject({
            allow: [
                ...PLATFORM_UI_MACRO_ALLOWLIST,
                "PROJECT_PANEL_REFRESH"
            ],
            allowFamilies: ["command"],
            allowRooms: ["workspace.left"]
        });
        expect(runtime.bus.getReplayConfig()).toMatchObject({
            allow: [
                ...PLATFORM_UI_MACRO_ALLOWLIST,
                "PROJECT_PANEL_REFRESH"
            ],
            allowRooms: ["workspace.left"],
            delayMs: 0
        });

        runtime.bus.getSender().sendMessage({
            head: "job",
            body: {
                name: "PROJECT_PANEL_REFRESH",
                family: "command",
                room: "workspace.left.properties",
                meta: {
                    target: {
                        pluginId: "PropertyPanel",
                        instanceId: "leftPropertyPanel"
                    },
                    source: "recorded-left"
                }
            }
        });
        runtime.bus.getSender().sendMessage({
            head: "job",
            body: {
                name: "PROJECT_PANEL_REFRESH",
                family: "command",
                room: "workspace.right.properties",
                meta: {
                    target: {
                        pluginId: "PropertyPanel",
                        instanceId: "rightPropertyPanel"
                    },
                    source: "recorded-right"
                }
            }
        });

        let records = runtime.bus.getRecordReplayLog(logKey);

        expect(leftPanel.lastRefreshPayload).toMatchObject({
            target: {
                pluginId: "PropertyPanel",
                instanceId: "leftPropertyPanel"
            },
            source: "recorded-left"
        });
        expect(rightPanel.lastRefreshPayload).toMatchObject({
            target: {
                pluginId: "PropertyPanel",
                instanceId: "rightPropertyPanel"
            },
            source: "recorded-right"
        });
        expect(records).toHaveLength(1);
        expect(records[0]).toMatchObject({
            normalizedName: "PROJECT_PANEL_REFRESH",
            family: "command",
            room: "workspace.left.properties",
            recordable: true,
            replayable: true
        });

        let siblingRecord = {
            phase: "send",
            normalizedName: "PROJECT_PANEL_REFRESH",
            family: "command",
            room: "workspace.right.properties",
            replayable: true,
            raw: {
                head: "job",
                body: {
                    name: "PROJECT_PANEL_REFRESH",
                    family: "command",
                    room: "workspace.right.properties",
                    meta: {
                        target: {
                            pluginId: "PropertyPanel",
                            instanceId: "rightPropertyPanel"
                        },
                        source: "sibling-record"
                    }
                }
            }
        };
        let replayRecords = records.concat([siblingRecord]);
        let preflight = createBusReplayPreflight(runtime.bus, replayRecords);

        expect(preflight).toMatchObject({
            ok: true,
            replayableCount: 1,
            skipped: [{
                index: 1,
                normalizedName: "PROJECT_PANEL_REFRESH",
                room: "workspace.right.properties",
                reason: "not-allowlisted",
                filterDecision: {
                    reason: "room-not-allowed"
                }
            }]
        });
        expect(preflight.routeDiagnostics).toEqual([
            expect.objectContaining({
                normalizedName: "PROJECT_PANEL_REFRESH",
                room: "workspace.left.properties",
                routeSummary: expect.objectContaining({
                    routeFound: true,
                    routeType: "owner",
                    owner: {
                        pluginId: "PropertyPanel",
                        instanceId: "leftPropertyPanel"
                    }
                })
            })
        ]);

        leftPanel.lastRefreshPayload = undefined;
        rightPanel.lastRefreshPayload = undefined;
        runtime.bus.setRecorderConfig(null);

        let replay = await replayBusRecords(runtime.bus, replayRecords);

        expect(replay).toMatchObject({
            ok: true,
            replayedCount: 1,
            replayedNames: ["PROJECT_PANEL_REFRESH"]
        });
        expect(leftPanel.lastRefreshPayload).toMatchObject({
            target: {
                pluginId: "PropertyPanel",
                instanceId: "leftPropertyPanel"
            },
            source: "recorded-left"
        });
        expect(rightPanel.lastRefreshPayload).toBeUndefined();
    });

    it("keeps visible component tree assembly independent from plugin assembly presentation", () => {
        let jsonObject = {
            name: "layout-only-visible-tree",
            plugins: {
                catalog: [],
                assembly: [{
                    target: {
                        pluginId: "AssemblyOnlyPanel",
                        instanceId: null
                    },
                    presentation: {
                        placementArea: "right"
                    }
                }]
            },
            layout: {
                children: [{
                    component: "TabbedPane",
                    role: "left",
                    runtime: {
                        pluginId: "GenericTabs",
                        instanceId: "leftTabs",
                        room: "workspace.left.tabs"
                    }
                }, {
                    component: "TabbedPane",
                    role: "right",
                    runtime: {
                        pluginId: "GenericTabs",
                        instanceId: "rightTabs",
                        room: "workspace.right.tabs"
                    }
                }, {
                    component: "ExternalPluginHost",
                    role: "right",
                    runtime: {
                        pluginId: "ReactEditorHost",
                        instanceId: "reactEditorHost",
                        room: "workspace.react.editor.host"
                    },
                    state: {
                        target: {
                            pluginId: "ReactEditor",
                            instanceId: "reactEditor"
                        }
                    }
                }]
            }
        };
        let runtimeConfig = new RuntimeConfig({
            jsonObject: jsonObject
        });
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let bus = new Bus();
        let environment = bootstrap.createEnvironment(runtimeConfig.getFrameEnvironmentDefinition());
        let root = new TestRoot();

        bootstrap.bindEnvironmentToRuntime(environment, bus);
        root.buildFromEnvironment(environment);

        expect(root.getChildComponents().map((component) => component.getName())).toEqual([
            "TabbedPane",
            "TabbedPane",
            "ExternalPluginHost"
        ]);
        expect(root.getChildrenInRole("right").map((component) => component.getName())).toEqual([
            "TabbedPane",
            "ExternalPluginHost"
        ]);
        expect(bus.getPluginInstanceResolver().resolveAllByPluginId("GenericTabs").map((instance) => {
            let component = typeof instance.getComponent === "function"
                ? instance.getComponent()
                : instance;
            return component.getRuntimeInstanceId();
        }).sort()).toEqual([
            "leftTabs",
            "rightTabs"
        ]);
        expect(bus.getPluginInstanceResolver().resolve("AssemblyOnlyPanel")).toBe(null);
        expect(runtimeConfig.getFrameEnvironmentDefinition().children).toEqual(jsonObject.layout.children);
    });

    it("roundtrips a runtime layout config through live frame export and rebuild", () => {
        let bootstrap = new PlatformBootstrap({
            componentFactory: new ComponentFactory({
                ProjectPanel: ProjectPanel
            }),
            replayPresetCatalog: new ReplayPresetCatalog({
                presets: [WORKSPACE_REPLAY_PRESET]
            }),
            queueTransportFactory() {
                return {
                    postMessage() {
                    },
                    addEventListener() {
                    },
                    removeEventListener() {
                    }
                };
            },
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let initialConfig = {
            name: "roundtrip-env",
            title: "Roundtrip Env",
            description: "Layout persistence",
            mountSelector: "#app2",
            platform: {
                builtinDocumentWorkbench: {
                    enabled: false
                }
            },
            styles: {
                css: [{
                    href: STUDIO_THEME_STYLE_HREF,
                    rel: "stylesheet"
                }]
            },
            plugins: {
                catalog: [],
                assembly: []
            },
            automation: {
                recordReplay: {
                    presets: [{
                        id: "workspace"
                    }]
                }
            },
            layout: {
                children: [{
                    component: "TabbedPane",
                    role: "center",
                    runtime: {
                        pluginId: "WorkspaceTabs",
                        instanceId: "workspaceTabs",
                        room: "workspace.host"
                    },
                    state: {
                        contentSwitchStrategy: "active-mounted",
                        contexts: [{
                            contextId: "ctx-home",
                            title: "Home",
                            content: {
                                component: "ProjectPanel",
                                runtime: {
                                    pluginId: "HomePane",
                                    instanceId: "homePane",
                                    room: "workspace.home"
                                }
                            }
                        }],
                        activeContextId: "ctx-home"
                    }
                }, {
                    component: "Instruments",
                    role: "left",
                    state: {
                        position: "left",
                        items: [{
                            id: "tool-home",
                            target: {
                                pluginId: "HomeTool",
                                instanceId: "homeTool"
                            }
                        }]
                    }
                }, {
                    component: "Palettes",
                    role: "right",
                    state: {
                        position: "right",
                        sizeMode: "normal",
                        slots: [{
                            id: "palette-home",
                            target: {
                                pluginId: "HomePalette",
                                instanceId: "homePalette"
                            }
                        }]
                    }
                }]
            }
        };
        let first = bootstrap.bootstrap(new RuntimeConfig({
            jsonObject: initialConfig
        }));
        let workspaceTabs = first.frame.getChildrenInRole("center")[0];
        let previewPane = new ProjectPanel();
        let previewDetailsTabs = new TabbedPane();

        previewPane.setComponentConfigName("ProjectPanel");
        previewPane.setRuntimeContract({
            pluginId: "PreviewPane",
            instanceId: "previewPane",
            room: "workspace.preview"
        });
        previewDetailsTabs.setRuntimeContract({
            pluginId: "PreviewDetailsTabs",
            instanceId: "previewDetailsTabs",
            room: "workspace.preview.details",
            transport: {}
        });
        previewPane.addTo("details", previewDetailsTabs);
        workspaceTabs.openContext({
            contextId: "ctx-preview",
            title: "Preview",
            content: previewPane,
            select: true
        });

        expect(first.bus.getPluginInstanceResolver().resolve({
            pluginId: "PreviewPane",
            instanceId: "previewPane"
        })).toBe(previewPane);
        expect(first.bus.getPluginDefinitionRegistry().getDefinition({
            pluginId: "PreviewPane",
            instanceId: "previewPane"
        })).toBeTruthy();
        expect(first.bus.getPluginInstanceResolver().resolve({
            pluginId: "PreviewDetailsTabs",
            instanceId: "previewDetailsTabs"
        }).getComponent()).toBe(previewDetailsTabs);

        workspaceTabs.closeContext("ctx-preview");

        expect(first.bus.getPluginInstanceResolver().resolve({
            pluginId: "PreviewPane",
            instanceId: "previewPane"
        })).toBe(null);
        expect(first.bus.getPluginDefinitionRegistry().getDefinition({
            pluginId: "PreviewPane",
            instanceId: "previewPane"
        })).toBe(null);
        expect(first.bus.getPluginInstanceResolver().resolve({
            pluginId: "PreviewDetailsTabs",
            instanceId: "previewDetailsTabs"
        })).toBe(null);
        expect(first.bus.getPluginDefinitionRegistry().getDefinition({
            pluginId: "PreviewDetailsTabs",
            instanceId: "previewDetailsTabs"
        })).toBe(null);

        workspaceTabs.openContext({
            contextId: "ctx-preview",
            title: "Preview",
            content: previewPane,
            select: true
        });
        expect(first.bus.getPluginInstanceResolver().resolve({
            pluginId: "PreviewDetailsTabs",
            instanceId: "previewDetailsTabs"
        }).getComponent()).toBe(previewDetailsTabs);

        let exported = first.frame.toConfig();

        expect(exported).toMatchObject({
            name: "roundtrip-env",
            title: "Roundtrip Env",
            description: "Layout persistence",
            mountSelector: "#app2",
            platform: initialConfig.platform,
            styles: initialConfig.styles,
            plugins: initialConfig.plugins,
            automation: initialConfig.automation
        });
        expect(exported).not.toHaveProperty("children");
        expect(exported.layout.children).toHaveLength(3);
        expect(exported.layout.children[0]).toMatchObject({
            component: "TabbedPane",
            role: "center",
            runtime: {
                pluginId: "WorkspaceTabs",
                instanceId: "workspaceTabs",
                room: "workspace.host"
            },
            state: {
                contentSwitchStrategy: "active-mounted",
                activeContextId: "ctx-preview",
                contexts: [{
                    contextId: "ctx-home",
                    title: "Home",
                    content: {
                        component: "ProjectPanel",
                        runtime: {
                            pluginId: "HomePane",
                            instanceId: "homePane",
                            room: "workspace.home"
                        }
                    }
                }, {
                    contextId: "ctx-preview",
                    title: "Preview",
                    content: {
                        component: "ProjectPanel",
                        runtime: {
                            pluginId: "PreviewPane",
                            instanceId: "previewPane",
                            room: "workspace.preview"
                        }
                    }
                }]
            }
        });
        expect(exported.layout.children[1]).toMatchObject({
            component: "Instruments",
            role: "left",
            state: {
                position: "left",
                items: [{
                    id: "tool-home",
                    target: {
                        pluginId: "HomeTool",
                        instanceId: "homeTool"
                    }
                }]
            }
        });
        expect(exported.layout.children[2]).toMatchObject({
            component: "Palettes",
            role: "right",
            state: {
                position: "right",
                sizeMode: "normal",
                slots: [{
                    id: "palette-home",
                    target: {
                        pluginId: "HomePalette",
                        instanceId: "homePalette"
                    }
                }]
            }
        });

        let second = bootstrap.bootstrap(new RuntimeConfig({
            jsonObject: exported
        }));
        let restoredTabs = second.frame.getChildrenInRole("center")[0];
        let restoredInstruments = second.frame.getChildrenInRole("left")[0];
        let restoredPalettes = second.frame.getChildrenInRole("right")[0];

        expect(restoredTabs.getActiveContextId()).toBe("ctx-preview");
        expect(restoredTabs.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-home",
            "ctx-preview"
        ]);
        expect(restoredTabs.getContextComponent("ctx-home")).toBeInstanceOf(ProjectPanel);
        expect(restoredTabs.getContextComponent("ctx-preview")).toBeInstanceOf(ProjectPanel);
        expect(second.bus.getPluginInstanceResolver().resolve({
            pluginId: "WorkspaceTabs",
            instanceId: "workspaceTabs"
        })).toBeTruthy();
        expect(second.bus.getPluginInstanceResolver().resolve({
            pluginId: "HomePane",
            instanceId: "homePane"
        })).toBe(restoredTabs.getContextComponent("ctx-home"));
        expect(second.bus.getPluginInstanceResolver().resolve({
            pluginId: "PreviewPane",
            instanceId: "previewPane"
        })).toBe(restoredTabs.getContextComponent("ctx-preview"));
        let restoredPreviewDetailsTabs = restoredTabs
            .getContextComponent("ctx-preview")
            .getChildrenInRole("details")[0];
        expect(second.bus.getPluginInstanceResolver().resolve({
            pluginId: "PreviewDetailsTabs",
            instanceId: "previewDetailsTabs"
        }).getComponent()).toBe(restoredPreviewDetailsTabs);
        expect(restoredInstruments.getStateEnvironment()).toEqual(exported.layout.children[1].state);
        expect(restoredPalettes.getStateEnvironment()).toEqual(exported.layout.children[2].state);
        expect(second.frame.toConfig()).toEqual(exported);
    });

    it("tracks runtime components added directly to the live frame", () => {
        let bootstrap = new PlatformBootstrap({
            componentFactory: new ComponentFactory({
                ProjectPanel: ProjectPanel
            }),
            queueTransportFactory() {
                return {
                    postMessage() {},
                    addEventListener() {},
                    removeEventListener() {}
                };
            },
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let runtime = bootstrap.bootstrap(new RuntimeConfig({
            jsonObject: {
                name: "dynamic-frame-env",
                layout: {
                    children: []
                }
            }
        }));
        let panel = new ProjectPanel();
        panel.setComponentConfigName("ProjectPanel");
        panel.setRuntimeContract({
            pluginId: "DynamicRootPanel",
            instanceId: "dynamicRootPanel",
            room: "workspace.dynamic.root"
        });

        runtime.frame.addTo("right", panel);

        expect(runtime.bus.getPluginInstanceResolver().resolve({
            pluginId: "DynamicRootPanel",
            instanceId: "dynamicRootPanel"
        })).toBe(panel);
        expect(runtime.bus.getPluginDefinitionRegistry().getDefinition({
            pluginId: "DynamicRootPanel",
            instanceId: "dynamicRootPanel"
        })).toBeTruthy();

        runtime.frame.removeComponent(panel);

        expect(runtime.bus.getPluginInstanceResolver().resolve({
            pluginId: "DynamicRootPanel",
            instanceId: "dynamicRootPanel"
        })).toBe(null);
        expect(runtime.bus.getPluginDefinitionRegistry().getDefinition({
            pluginId: "DynamicRootPanel",
            instanceId: "dynamicRootPanel"
        })).toBe(null);
    });

    it("resolves runtime children through the public child snapshot contract", () => {
        let bootstrap = new PlatformBootstrap();
        let child = new ProjectPanel();
        let component = {
            getChildComponents() {
                return [child, null, "not-a-component"];
            }
        };
        Object.defineProperty(component, "components", {
            get() {
                throw new Error("raw child storage must not be accessed");
            }
        });

        expect(bootstrap.resolveRuntimeChildren(component)).toEqual([child]);
    });

    it("keeps distributed env component nodes on canonical role/runtime contract", () => {
        let env = loadExampleEnv("workbench");
        let nodes = collectComponentNodes(env);
        let tabbedPaneNodes = nodes.filter((node) => node.component === "TabbedPane");
        let externalHostNodes = nodes.filter((node) => node.component === "ExternalPluginHost");

        expect(env).not.toHaveProperty("children");
        expect(env.layout.children).toBeTruthy();
        expect(tabbedPaneNodes.map((node) => node.runtime.instanceId).sort()).toEqual([
            "inspectorTabs",
            "previewTabs",
            "workspaceTabs"
        ]);
        expect(externalHostNodes.map((node) => node.runtime.instanceId)).toEqual([
            "plugVisHost"
        ]);
        expect(externalHostNodes[0].state.target).toEqual({
            pluginId: "PlugVis",
            instanceId: null
        });
        expect(externalHostNodes[0].state.visible).toBe(false);

        for (let i = 0; i < nodes.length; i++) {
            expect(nodes[i]).not.toHaveProperty("space");
            expect(typeof nodes[i].role).toBe("string");
            expect(nodes[i].role.length).toBeGreaterThan(0);
        }
    });

    it("keeps distributed envs on the studio template and stylesheet path", () => {
        let envNames = ["workbench", "starter"];

        for (let i = 0; i < envNames.length; i++) {
            let env = loadExampleEnv(envNames[i]);
            let runtimeConfig = new RuntimeConfig({
                jsonObject: env
            });

            expect(env.theme).toEqual({
                templatePack: "studio"
            });
            expect(collectTopLevelStyleHrefs(env)).toContain(STUDIO_THEME_STYLE_HREF);
            expect(runtimeConfig.getThemeDiagnostics()).toMatchObject({
                healthy: true,
                summary: {
                    templates: expect.any(Number),
                    errors: 0
                },
                issues: []
            });
            expect(runtimeConfig.getThemeConfig().templates.Frame.html).toContain("studio-page__frame");
        }
    });

    it("keeps smoke runner free of legacy app stylesheet wiring", () => {
        let html = loadSmokeRunnerHtml();

        expect(html).not.toContain("/src/style.css");
        expect(html).not.toContain("ym-");
        expect(html).toContain("/dist/yoomount.js");
    });

    it("does not ship the legacy app stylesheet source", () => {
        expect(existsSync("src/style.css")).toBe(false);
    });

    it("does not ship legacy component html template sources", () => {
        expect(collectFilesUnder("src/components/html")).toEqual([]);
    });

    it("builds distributed env with independent workspace and inspector tabbed panes", () => {
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let bus = new Bus();
        let runtimeConfig = new RuntimeConfig({
            jsonObject: loadExampleEnv("workbench")
        });
        let environment = bootstrap.createEnvironment(runtimeConfig.getFrameEnvironmentDefinition());
        let root = new TestRoot();

        bootstrap.bindEnvironmentToRuntime(environment, bus);
        root.buildFromEnvironment(environment);

        let rightComponents = root.getChildrenInRole("right");
        let leftComponents = root.getChildrenInRole("left");
        let workspaceTabs = bus.getPluginInstanceResolver().resolve({
            pluginId: "WorkspaceTabs",
            instanceId: "workspaceTabs"
        });
        let workspaceLayoutSplit = bus.getPluginInstanceResolver().resolve({
            pluginId: "WorkspaceLayoutSplit",
            instanceId: "workspaceLayoutSplit"
        });
        let workspaceSplit = bus.getPluginInstanceResolver().resolve({
            pluginId: "WorkspaceSplit",
            instanceId: "workspaceSplit"
        });
        let previewTabs = bus.getPluginInstanceResolver().resolve({
            pluginId: "PreviewTabs",
            instanceId: "previewTabs"
        });
        let pagePreviewSurface = bus.getPluginInstanceResolver().resolve({
            pluginId: "PagePreviewSurface",
            instanceId: "pagePreviewSurface"
        });
        let inspectorTabs = bus.getPluginInstanceResolver().resolve({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs"
        });
        let plugVisHost = bus.getPluginInstanceResolver().resolve({
            pluginId: "PlugVisHost",
            instanceId: "plugVisHost"
        });
        let revealFileDropZone = bus.getPluginInstanceResolver().resolve({
            pluginId: "RevealFileDropZone",
            instanceId: "revealFileDropZone"
        });

        expect(leftComponents.map((component) => component.getName())).toEqual([
            "DockArea"
        ]);
        let leftDockItems = leftComponents[0].getItems();
        expect(leftDockItems.map((component) => component.getName())).toEqual([
            "Instruments"
        ]);
        expect(leftDockItems[0].getItemCommandSpecById("tool-left-reveal")).toMatchObject({
            target: {
                pluginId: "WorkspaceLayoutSplit",
                instanceId: "workspaceLayoutSplit"
            },
            command: {
                kind: "split-pane-toggle",
                data: {
                    paneId: "left-reveal",
                    sizePx: 320
                }
            }
        });
        expect(leftDockItems[0].getItemCommandSpecById("tool-right-reveal")).toMatchObject({
            target: {
                pluginId: "WorkspaceLayoutSplit",
                instanceId: "workspaceLayoutSplit"
            },
            command: {
                kind: "split-pane-toggle",
                data: {
                    paneId: "right-reveal",
                    sizePx: 320
                }
            }
        });
        expect(rightComponents.map((component) => component.getName())).toEqual([
            "DockArea",
            "ExternalPluginHost"
        ]);
        expect(rightComponents[0]).toBeInstanceOf(DockArea);
        let rightDockItems = rightComponents[0].getItems();
        expect(rightDockItems.map((component) => component.getName())).toEqual([
            "Palettes",
            "Palettes"
        ]);
        expect(rightDockItems[1].getSlotDescriptors()).toEqual([]);
        expect(workspaceTabs).toBeTruthy();
        expect(workspaceLayoutSplit).toBeTruthy();
        expect(workspaceSplit).toBeTruthy();
        expect(previewTabs).toBeTruthy();
        expect(pagePreviewSurface).toBeTruthy();
        expect(inspectorTabs).toBeTruthy();
        expect(plugVisHost).toBeTruthy();
        let workspaceSplitComponent = typeof workspaceSplit.getComponent === "function"
            ? workspaceSplit.getComponent()
            : workspaceSplit;
        let workspaceLayoutSplitComponent = typeof workspaceLayoutSplit.getComponent === "function"
            ? workspaceLayoutSplit.getComponent()
            : workspaceLayoutSplit;
        let workspaceTabsComponent = typeof workspaceTabs.getComponent === "function"
            ? workspaceTabs.getComponent()
            : workspaceTabs;
        let previewTabsComponent = typeof previewTabs.getComponent === "function"
            ? previewTabs.getComponent()
            : previewTabs;
        expect(workspaceLayoutSplitComponent).toBeInstanceOf(SplitPane);
        expect(workspaceLayoutSplitComponent.getPaneIds()).toEqual([
            "left-reveal",
            "workspace",
            "right-reveal"
        ]);
        expect(workspaceLayoutSplitComponent.getChildrenInRole("workspace")).toContain(workspaceSplitComponent);
        expect(workspaceLayoutSplitComponent.getChildrenInRole("right-reveal").map((component) => component.getName())).toEqual([
            "FileDropZone"
        ]);
        expect(workspaceLayoutSplitComponent.getChildrenInRole("right-reveal")[0]).toBeInstanceOf(FileDropZone);
        expect(revealFileDropZone).toBeTruthy();
        expect(bus.getMessageRouter().getRouteDiagnostics({
            name: SPLIT_PANE_SET_PANE_VISIBILITY,
            family: "command",
            room: "workspace.layout.outer",
            meta: {
                target: {
                    pluginId: "WorkspaceLayoutSplit",
                    instanceId: "workspaceLayoutSplit"
                }
            }
        })).toMatchObject({
            routeFound: true,
            routeType: "owner",
            owner: {
                pluginId: "WorkspaceLayoutSplit",
                instanceId: "workspaceLayoutSplit"
            }
        });
        expect(workspaceSplitComponent).toBeInstanceOf(SplitPane);
        expect(workspaceSplitComponent.getStartComponents()).toContain(workspaceTabsComponent);
        expect(workspaceSplitComponent.getEndComponents()).toContain(previewTabsComponent);
        expect(previewTabsComponent.getCloseMode()).toBe("closable");
        expect(previewTabsComponent.getContextDescriptors().map((descriptor) => descriptor.label)).toEqual([
            "Preview",
            "Notes"
        ]);
        expect(previewTabsComponent.getContextDescriptors().map((descriptor) => descriptor.closable)).toEqual([
            true,
            true
        ]);
        let pagePreviewSurfaceComponent = typeof pagePreviewSurface.getComponent === "function"
            ? pagePreviewSurface.getComponent()
            : pagePreviewSurface;
        expect(pagePreviewSurfaceComponent).toBeInstanceOf(HtmlSurface);
        expect(pagePreviewSurfaceComponent.getSelectedNodeId()).toBe("hero");
        expect(pagePreviewSurfaceComponent.getViewportId()).toBe("desktop-preview");
        expect(previewTabsComponent.getContextComponent("preview")).toBe(pagePreviewSurfaceComponent);
        let inspectorTabsComponent = typeof inspectorTabs.getComponent === "function"
            ? inspectorTabs.getComponent()
            : inspectorTabs;
        let bravoSlot = rightDockItems[0].getSlotById("palette-bravo");
        expect(bravoSlot.getChildrenInRole("control")).toContain(inspectorTabsComponent);
        expect(inspectorTabsComponent.getCloseMode()).toBe("locked");
        expect(inspectorTabsComponent.getContextDescriptors().map((descriptor) => descriptor.label)).toEqual([
            "Панель",
            "Данные"
        ]);
        expect(inspectorTabsComponent.getContextDescriptors().map((descriptor) => descriptor.closable)).toEqual([
            false,
            false
        ]);
        expect(plugVisHost.getComponent().getTarget()).toEqual({
            pluginId: "PlugVis",
            instanceId: null
        });
        expect(plugVisHost.getComponent().isVisible()).toBe(false);
        expect(plugVisHost.getComponent().getHostedPluginDescriptor()).toMatchObject({
            target: {
                pluginId: "PlugVis",
                instanceId: null
            },
            visible: false,
            pluginBound: false
        });
        expect(bus.getPluginReferenceResolver().getPresentation({
            pluginId: "WorkspaceTabs",
            instanceId: "workspaceTabs"
        })).toMatchObject({
            pluginId: "WorkspaceTabs",
            instanceId: "workspaceTabs"
        });
        expect(bus.getPluginReferenceResolver().getPresentation({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs"
        })).toMatchObject({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs"
        });

        expect(() => bus.getMessageRouter().dispatch({
            name: TABBED_PANE_SELECT_TAB,
            family: "command",
            room: "workspace.host",
            payload: {
                tabId: "missing"
            }
        })).not.toThrow();
        expect(() => bus.getMessageRouter().dispatch({
            name: TABBED_PANE_SELECT_TAB,
            family: "command",
            room: "workspace.inspector.tabs",
            payload: {
                tabId: "missing"
            }
        })).not.toThrow();
        expect(() => bus.getMessageRouter().dispatch({
            name: SPLIT_PANE_REMOVE_PANE,
            family: "command",
            room: "workspace.layout.split",
            payload: {
                paneId: "missing"
            }
        })).not.toThrow();
    });

    it("removes the workbench preview tab group after closing its last tab through runtime commands", () => {
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let bus = new Bus();
        let runtimeConfig = new RuntimeConfig({
            jsonObject: loadExampleEnv("workbench")
        });
        let environment = bootstrap.createEnvironment(runtimeConfig.getFrameEnvironmentDefinition());
        let root = new TestRoot();

        bootstrap.bindEnvironmentToRuntime(environment, bus);
        root.buildFromEnvironment(environment);

        let workspaceSplit = bus.getPluginInstanceResolver().resolve({
            pluginId: "WorkspaceSplit",
            instanceId: "workspaceSplit"
        });
        let previewTabs = bus.getPluginInstanceResolver().resolve({
            pluginId: "PreviewTabs",
            instanceId: "previewTabs"
        });
        let workspaceSplitComponent = typeof workspaceSplit.getComponent === "function"
            ? workspaceSplit.getComponent()
            : workspaceSplit;
        let previewTabsComponent = typeof previewTabs.getComponent === "function"
            ? previewTabs.getComponent()
            : previewTabs;

        expect(workspaceSplitComponent.getPaneIds()).toEqual(["start", "end"]);
        expect(workspaceSplitComponent.getEndComponents()).toContain(previewTabsComponent);
        expect(previewTabsComponent.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "preview",
            "notes"
        ]);

        expect(bus.getMessageRouter().dispatch({
            name: TABBED_PANE_CLOSE_TAB,
            family: "command",
            room: "workspace.preview.tabs",
            meta: {
                contextId: "preview"
            }
        })).toBe(true);
        bus.getQueueTransport().flush();

        expect(previewTabsComponent.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "notes"
        ]);
        expect(workspaceSplitComponent.getPaneIds()).toEqual(["start", "end"]);
        expect(workspaceSplitComponent.getEndComponents()).toContain(previewTabsComponent);
        expect(bus.getDispatchErrorLog()).toEqual([]);

        expect(bus.getMessageRouter().dispatch({
            name: TABBED_PANE_CLOSE_TAB,
            family: "command",
            room: "workspace.preview.tabs",
            meta: {
                contextId: "notes"
            }
        })).toBe(true);
        bus.getQueueTransport().flush();

        expect(previewTabsComponent.getContextDescriptors()).toEqual([]);
        expect(previewTabsComponent.getParent()).toBe(null);
        expect(workspaceSplitComponent.getPaneIds()).toEqual(["start"]);
        expect(workspaceSplitComponent.getEndComponents()).toEqual([]);
        expect(bus.getDispatchErrorLog()).toEqual([]);
    });

    it("registers TabbedPane state content components as runtime plugins", () => {
        let bootstrap = new PlatformBootstrap({
            componentFactory: new ComponentFactory({
                ProjectPanel: ProjectPanel
            }),
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let bus = new Bus();
        let environment = bootstrap.createEnvironment({
            children: [{
                component: "TabbedPane",
                role: "center",
                runtime: {
                    pluginId: "InspectorTabs",
                    instanceId: "inspectorTabs",
                    room: "workspace.inspector.tabs"
                },
                state: {
                    contexts: [{
                        contextId: "ctx-inspector",
                        title: "Inspector",
                        content: {
                            component: "ProjectPanel",
                            runtime: {
                                pluginId: "InspectorPane",
                                instanceId: "inspectorPane",
                                room: "workspace.inspector"
                            }
                        }
                    }],
                    activeContextId: "ctx-inspector"
                }
            }]
        });
        let root = new TestRoot();

        bootstrap.bindEnvironmentToRuntime(environment, bus);
        root.buildFromEnvironment(environment);

        let tabbedPane = root.getChildrenInRole("center")[0];
        let content = tabbedPane.getContextComponent("ctx-inspector");
        let registeredContent = bus.getPluginInstanceResolver().resolve({
            pluginId: "InspectorPane",
            instanceId: "inspectorPane"
        });

        expect(content).toBeInstanceOf(ProjectPanel);
        expect(registeredContent).toBe(content);
        expect(bus.getPluginDefinitionRegistry().getDefinition({
            pluginId: "InspectorPane",
            instanceId: "inspectorPane"
        })).toMatchObject({
            pluginId: "InspectorPane",
            runtime: {
                instanceId: "inspectorPane",
                room: "workspace.inspector"
            }
        });
    });

    it("uses configured project-level component transport participants during env bootstrap", () => {
        let componentFactory = new ComponentFactory({
            ProjectPanel: ProjectPanel
        });
        let participantFactory = new ComponentTransportParticipantFactory({
            ProjectPanel: ProjectPanelTransportAdapter
        });
        let bootstrap = new PlatformBootstrap({
            componentFactory: componentFactory,
            componentTransportParticipantFactory: participantFactory,
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let bus = new Bus();
        let environment = bootstrap.createEnvironment({
            children: [{
                component: "ProjectPanel",
                role: "left",
                runtime: {
                    pluginId: "ProjectPanelRuntime",
                    instanceId: "projectPanel",
                    room: "workspace.project.panel"
                }
            }]
        });
        let root = new TestRoot();

        bootstrap.bindEnvironmentToRuntime(environment, bus);
        root.buildFromEnvironment(environment);

        let projectPanel = root.getChildrenInRole("left")[0];
        let participant = bus.getPluginInstanceResolver().resolve({
            instanceId: "projectPanel"
        });

        expect(projectPanel).toBeInstanceOf(ProjectPanel);
        expect(participant).toBeInstanceOf(ProjectPanelTransportAdapter);
        expect(participant.getComponent()).toBe(projectPanel);
        expect(bus.getPluginDefinitionRegistry().getDefinition("ProjectPanelRuntime")).toMatchObject({
            transport: {
                accept: {
                    PROJECT_PANEL_REFRESH: {
                        family: "command",
                        room: "workspace.project.panel"
                    }
                }
            }
        });
        expect(() => bus.getMessageRouter().dispatch({
            name: "PROJECT_PANEL_REFRESH",
            family: "command",
            room: "workspace.project.panel",
            payload: {
                version: 1
            }
        })).not.toThrow();
        expect(projectPanel.lastRefreshPayload).toEqual({
            version: 1
        });
        expect(() => bus.getMessageRouter().dispatch({
            name: "PROJECT_PANEL_REFRESH",
            family: "command",
            room: "workspace.other.panel",
            payload: {
                version: 2
            }
        })).toThrow("Messages with the name PROJECT_PANEL_REFRESH in family command and room workspace.other.panel is not registered!");
    });

    it("keeps repeated component plugin instances scoped by instance runtime contracts", () => {
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            }
        });
        let bus = new Bus();
        let environment = bootstrap.createEnvironment({
            children: [
                {
                    component: "TabbedPane",
                    role: "left",
                    runtime: {
                        pluginId: "GenericTabs",
                        instanceId: "leftTabs",
                        room: "workspace.left.tabs",
                        transport: {
                            accept: {
                                [TABBED_PANE_SELECT_TAB]: {
                                    family: "command"
                                }
                            },
                            publish: {},
                            subscribe: {}
                        },
                        capabilities: [{
                            name: "tab-surface",
                            scope: "room",
                            actions: ["inspect"]
                        }]
                    }
                },
                {
                    component: "TabbedPane",
                    role: "right",
                    runtime: {
                        pluginId: "GenericTabs",
                        instanceId: "rightTabs",
                        room: "workspace.right.tabs",
                        transport: {
                            accept: {
                                [TABBED_PANE_SELECT_TAB]: {
                                    family: "command"
                                }
                            },
                            publish: {},
                            subscribe: {}
                        },
                        capabilities: [{
                            name: "tab-surface",
                            scope: "room",
                            actions: ["inspect"]
                        }]
                    }
                }
            ]
        });
        let root = new TestRoot();

        bootstrap.bindEnvironmentToRuntime(environment, bus);
        root.buildFromEnvironment(environment);

        let instances = bus.getPluginInstanceResolver().resolveAllByPluginId("GenericTabs");
        let left = bus.getPluginInstanceResolver().resolve({instanceId: "leftTabs"});
        let right = bus.getPluginInstanceResolver().resolve({instanceId: "rightTabs"});

        expect(instances).toHaveLength(2);
        expect(left).toBeTruthy();
        expect(right).toBeTruthy();
        expect(bus.getCapabilityResolver().describe("tab-surface", {
            room: "workspace.left.tabs"
        })).toEqual([
            expect.objectContaining({
                capability: expect.objectContaining({
                    room: "workspace.left.tabs"
                }),
                provider: expect.objectContaining({
                    pluginId: "GenericTabs",
                    instanceId: "leftTabs"
                })
            })
        ]);
        expect(bus.getCapabilityResolver().describe("tab-surface", {
            room: "workspace.right.tabs"
        })).toEqual([
            expect.objectContaining({
                capability: expect.objectContaining({
                    room: "workspace.right.tabs"
                }),
                provider: expect.objectContaining({
                    pluginId: "GenericTabs",
                    instanceId: "rightTabs"
                })
            })
        ]);

        expect(() => bus.getMessageRouter().dispatch({
            name: TABBED_PANE_SELECT_TAB,
            family: "command",
            room: "workspace.left.tabs",
            payload: {
                tabId: "missing"
            }
        })).not.toThrow();
        expect(() => bus.getMessageRouter().dispatch({
            name: TABBED_PANE_SELECT_TAB,
            family: "command",
            room: "workspace.right.tabs",
            payload: {
                tabId: "missing"
            }
        })).not.toThrow();

        bus.unregisterPlugin(left);

        expect(() => bus.getMessageRouter().dispatch({
            name: TABBED_PANE_SELECT_TAB,
            family: "command",
            room: "workspace.left.tabs",
            payload: {
                tabId: "missing"
            }
        })).toThrow("Messages with the name " + TABBED_PANE_SELECT_TAB + " in family command and room workspace.left.tabs is not registered!");
        expect(() => bus.getMessageRouter().dispatch({
            name: TABBED_PANE_SELECT_TAB,
            family: "command",
            room: "workspace.right.tabs",
            payload: {
                tabId: "missing"
            }
        })).not.toThrow();
    });

    it("prepares runtime config by resolving plugin catalog manifest refs before bootstrap", async () => {
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            },
            pluginCatalogManifestResolver: new PluginCatalogManifestResolver({
                manifestLoader: new PluginManifestModuleLoader({
                    loadModule: async () => ({
                        default: {
                            identity: {
                                id: "plug.viewer",
                                version: "0.1.0",
                                title: "Viewer"
                            },
                            runtime: {
                                visual: true,
                                lazyLoad: true,
                                deferredEndpointAllowed: true,
                                singleton: true
                            },
                            transport: {
                                accept: {
                                    OPEN: {
                                        family: "command",
                                        room: "workspace.viewer"
                                    }
                                },
                                publish: {},
                                subscribe: {}
                            },
                            capabilities: [],
                            requires: {
                                capabilities: [],
                                optionalCapabilities: []
                            },
                            config: {
                                schema: {},
                                defaults: {}
                            }
                        }
                    })
                })
            })
        });
        let config = new RuntimeConfig({
            jsonObject: {
                plugins: {
                    catalog: [{
                        manifestRef: "dist/plug.viewer.manifest.js",
                        self: {
                            src: "dist/plug.viewer.js",
                            type: "module"
                        }
                    }],
                    assembly: [{
                        target: {
                            pluginId: "plug.viewer",
                            instanceId: null
                        },
                        activation: {
                            eager: false
                        }
                    }]
                }
            },
            queueTransport: {
                type: "worker",
                url: "/queue.js"
            }
        });

        let prepared = await bootstrap.prepareConfig(config);

        expect(prepared).not.toBe(config);
        expect(prepared.getQueueTransportConfig()).toEqual({
            type: "worker",
            url: "/queue.js",
            terminateOnDispose: true
        });
        expect(prepared.getPluginAssemblyConfig().catalog.getDefinition("plug.viewer")).toMatchObject({
            pluginId: "plug.viewer",
            manifest: {
                identity: {
                    id: "plug.viewer"
                }
            },
            transport: {
                accept: {
                    OPEN: {
                        family: "command",
                        room: "workspace.viewer",
                        deferredPolicy: "buffer"
                    }
                }
            }
        });
    });

    it("activates lazy external host targets from resolved manifest assembly", async () => {
        let postedMessages = [];
        let queueTransport = {
            postMessage(message) {
                postedMessages.push(message);
            },
            addEventListener() {
            },
            removeEventListener() {
            }
        };
        let bootstrap = new PlatformBootstrap({
            assetLoader: {
                appendAll() {
                    return [];
                }
            },
            queueTransportFactory() {
                return queueTransport;
            },
            pluginCatalogManifestResolver: new PluginCatalogManifestResolver({
                manifestLoader: new PluginManifestModuleLoader({
                    loadModule: async () => ({
                        default: {
                            identity: {
                                id: "plug.viewer",
                                version: "0.1.0",
                                title: "Viewer"
                            },
                            runtime: {
                                visual: true,
                                lazyLoad: true,
                                deferredEndpointAllowed: true
                            },
                            transport: {
                                accept: {
                                    OPEN: {
                                        family: "command",
                                        room: "workspace.viewer"
                                    }
                                },
                                publish: {},
                                subscribe: {}
                            },
                            capabilities: [],
                            requires: {
                                capabilities: [],
                                optionalCapabilities: []
                            }
                        }
                    })
                })
            })
        });
        let prepared = await bootstrap.prepareConfig(new RuntimeConfig({
            jsonObject: {
                plugins: {
                    catalog: [{
                        manifestRef: "dist/plug.viewer.manifest.js",
                        self: {
                            src: "dist/plug.viewer.js",
                            type: "module"
                        }
                    }],
                    assembly: [{
                        target: {
                            pluginId: "plug.viewer",
                            instanceId: "viewerA"
                        },
                        activation: {
                            eager: false
                        }
                    }]
                },
                layout: {
                    children: [{
                        component: "ExternalPluginHost",
                        role: "center",
                        runtime: {
                            pluginId: "ViewerHost",
                            instanceId: "viewerHost",
                            room: "workspace.viewer.host"
                        },
                        state: {
                            target: {
                                pluginId: "plug.viewer",
                                instanceId: "viewerA"
                            }
                        }
                    }]
                }
            }
        }));

        bootstrap.bootstrap(prepared);

        let messageNames = postedMessages.map((message) => message.body.name);
        let declareIndex = messageNames.indexOf("DECLARE_PLUGIN_DEFINITION");
        let activateIndex = messageNames.indexOf("ACTIVATE_DEFERRED_PLUGIN");

        expect(declareIndex).toBeGreaterThanOrEqual(0);
        expect(activateIndex).toBeGreaterThan(declareIndex);
        expect(postedMessages[activateIndex].body.meta).toEqual(expect.objectContaining({
            target: {
                pluginId: "plug.viewer",
                instanceId: "viewerA"
            }
        }));
    });

});
