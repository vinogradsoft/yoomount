import {describe, expect, it, vi} from "vitest";
import Component from "../../src/components/Component.js";
import Container from "../../src/components/Container.js";
import {createContainerUiStub} from "../support/componentUiStubs.js";

class TestContainer extends Container {

    constructor() {
        super();
        this.setUI(createContainerUiStub());
    }

}

class OtherTestContainer extends Container {

    constructor() {
        super();
        this.setUI(createContainerUiStub());
    }

}

class TestComponent extends Component {

    constructor() {
        super();
        this.setUI(createContainerUiStub());
    }

    transform() {
    }

}

function createSlottedUiStub() {
    let stub = createContainerUiStub();
    stub.resolveRole = function(component, role) {
        if (typeof role === 'string' && role.length > 0) {
            return role;
        }
        return 'main';
    };
    stub.getDefaultRole = function() {
        return 'main';
    };
    stub.getRoleSelector = function(component, role) {
        if (role === 'main') return '.main';
        if (role === 'secondary') return '.secondary';
        return null;
    };
    return stub;
}

class SlottedTestContainer extends Container {

    constructor() {
        super();
        this.setUI(createSlottedUiStub());
    }

}

describe("Component and Container", () => {
    it("notifies effective UI availability through direct owners without changing child visibility or document state", () => {
        let outer = new TestContainer(), inner = new TestContainer(), child = new TestComponent();
        outer.add(inner); inner.add(child); outer.insertToDocument();
        let events = [];
        let ownVisibility = {componentVisible: vi.fn(), componentHidden: vi.fn()};
        let documentEvents = {insert: vi.fn(), remove: vi.fn()};
        child.addComponentChangeListener(ownVisibility);
        child.addComponentChangeListener({componentUiAvailabilityChanged(event) {
            events.push({source: event.getSource(), available: event.getValue()});
        }});
        child.addDocumentChangedListener(documentEvents);

        outer.setVisible(false);
        outer.setVisible(false);
        expect(child.isUiAvailable()).toBe(false);
        expect(child.isVisible()).toBe(true);
        expect(child.isDocumentInserted()).toBe(true);
        outer.setVisible(true);
        expect(child.isUiAvailable()).toBe(true);
        expect(events).toEqual([{source: child, available: false}, {source: child, available: true}]);
        for (let listener of [...Object.values(ownVisibility), ...Object.values(documentEvents)]) {
            expect(listener).not.toHaveBeenCalled();
        }

        let hidden = new TestContainer();
        hidden.setVisible(false); hidden.insertToDocument();
        hidden.add(inner);
        expect(child.isUiAvailable()).toBe(false);
        hidden.setVisible(true);
        expect(child.isUiAvailable()).toBe(true);
        child.setVisible(false);
        hidden.setVisible(false); hidden.setVisible(true);
        expect(child.isVisible()).toBe(false);
        expect(child.isUiAvailable()).toBe(false);
        hidden.removeFromDocument();
    });


    it("preserves the developer-facing base component API", () => {
        let component = new TestComponent();
        let methods = [
            "getName",
            "setName",
            "getComponentConfigName",
            "setComponentConfigName",
            "getId",
            "setId",
            "getUI",
            "setUI",
            "getHtml",
            "transform",
            "setVisible",
            "isVisible",
            "setMenu",
            "getMenu",
            "setBus",
            "getBus",
            "setSender",
            "getSender",
            "setRole",
            "getRole",
            "setParent",
            "getParent",
            "getTopAncestor",
            "setRoleTemplate",
            "getRoleTemplate",
            "getRoleTarget",
            "setRuntimeContract",
            "getRuntimeIdentity",
            "getRuntimeContractEnvironment",
            "matchesRuntimeTarget",
            "createRuntimeIntentMeta",
            "createRuntimeMessageOptions",
            "createRuntimeJobMessage",
            "createRuntimeCommandJobMessage",
            "createRuntimeFactJobMessage",
            "requestRuntimeIntent",
            "requestRuntimeCommand",
            "publishRuntimeFact",
            "getTransportMessageDescriptors",
            "getCapabilityDeclarations",
            "getCapabilityApi",
            "getDraggableProgram",
            "setDraggableProgram",
            "getDndCapabilityDeclarations",
            "addPropertyChangeListener",
            "removePropertyChangeListener",
            "addComponentChangeListener",
            "removeComponentChangeListener",
            "addDocumentChangedListener",
            "removeDocumentChangedListener",
            "insertToDocument",
            "removeFromDocument",
            "isDocumentInserted",
            "unmountFromDom",
            "mountToDom",
            "isDomMounted"
        ];

        for (let method of methods) {
            expect(typeof component[method], method).toBe("function");
        }
    });

    it("delegates developer-facing DOM service methods to the installed UI", () => {
        let component = new TestComponent();
        let ui = createContainerUiStub();
        ui.unmountFromDom = vi.fn(() => true);
        ui.mountToDom = vi.fn(() => true);
        ui.isDomMounted = vi.fn(() => true);

        component.setUI(ui);

        expect(component.unmountFromDom()).toBe(true);
        expect(component.mountToDom("main", 2)).toBe(true);
        expect(component.isDomMounted()).toBe(true);
        expect(ui.unmountFromDom).toHaveBeenCalledWith(component);
        expect(ui.mountToDom).toHaveBeenCalledWith(component, "main", 2);
        expect(ui.isDomMounted).toHaveBeenCalledWith(component);
    });

    it("resolves template role targets through the installed UI for all components", () => {
        let component = new TestComponent();
        let ui = createContainerUiStub();
        let target = {role: "content"};
        ui.resolveRoleTarget = vi.fn(() => target);

        component.setUI(ui);

        expect(component.getRoleTarget("content")).toBe(target);
        expect(ui.resolveRoleTarget).toHaveBeenCalledWith(component, "content");
    });

    it("preserves the developer-facing container composition API", () => {
        let container = new TestContainer();
        let methods = [
            "add",
            "addTo",
            "insertChild",
            "removeComponent",
            "moveChildToRoleIndex",
            "transferChildToRoleIndex",
            "getChildComponents",
            "getChildrenInRole",
            "getChildInRole",
            "hasChildrenInRole",
            "getChildrenByRuntimeTarget",
            "getChildByRuntimeTarget",
            "hasChildRuntimeTarget",
            "describeChildRuntimeTarget",
            "getChildIndexInRole",
            "getRoleTarget",
            "setRoleOverride",
            "getRoleOverride",
            "setDropZoneProgram",
            "getDropZoneProgram",
            "getDropZoneProgramNames",
            "applyRoleOverrides",
            "getRoleOverridesEnvironment",
            "setHierarchyManager"
        ];

        for (let method of methods) {
            expect(typeof container[method], method).toBe("function");
        }
    });

    it("provides document lifecycle events for leaf component authors", () => {
        let component = new TestComponent();
        let inserted = [];
        let removed = [];
        let listener = {
            insert(event) {
                inserted.push(event);
            },
            remove(event) {
                removed.push(event);
            }
        };

        expect(component.addDocumentChangedListener(null)).toBe(false);
        expect(component.addDocumentChangedListener(listener)).toBe(true);
        expect(component.addDocumentChangedListener(listener)).toBe(false);

        expect(component.insertToDocument()).toBe(true);
        expect(component.insertToDocument()).toBe(false);
        expect(component.removeFromDocument()).toBe(true);
        expect(component.removeFromDocument()).toBe(false);

        expect(component.isDocumentInserted()).toBe(false);
        expect(inserted).toHaveLength(1);
        expect(removed).toHaveLength(1);
        expect(inserted[0].getSource()).toBe(component);
        expect(inserted[0].getChild()).toBe(component);
        expect(removed[0].getSource()).toBe(component);
        expect(removed[0].getChild()).toBe(component);
        expect(component.removeDocumentChangedListener(listener)).toBe(true);
        expect(component.removeDocumentChangedListener(listener)).toBe(false);
    });

    it("allows document lifecycle listeners to subscribe to only one direction", () => {
        let component = new TestComponent();
        let inserted = [];
        let listener = {
            insert(event) {
                inserted.push(event);
            }
        };

        component.addDocumentChangedListener(listener);

        expect(component.insertToDocument()).toBe(true);
        expect(() => component.removeFromDocument()).not.toThrow();
        expect(inserted).toHaveLength(1);
    });

    it("propagates document lifecycle to child components without duplicate events", () => {
        let parent = new TestContainer();
        let child = new TestComponent();
        let inserted = [];
        let removed = [];

        child.addDocumentChangedListener({
            insert(event) {
                inserted.push(event);
            },
            remove(event) {
                removed.push(event);
            }
        });
        parent.add(child);

        expect(parent.insertToDocument()).toBe(true);
        expect(parent.insertToDocument()).toBe(false);
        expect(child.isDocumentInserted()).toBe(true);
        expect(inserted).toHaveLength(1);

        expect(parent.removeFromDocument()).toBe(true);
        expect(parent.removeFromDocument()).toBe(false);
        expect(child.isDocumentInserted()).toBe(false);
        expect(removed).toHaveLength(1);
    });

    it("exposes boolean visibility state and listener operation status", () => {
        let component = new TestComponent();
        let visibleEvents = [];
        let hiddenEvents = [];
        let listener = {
            componentVisible(event) {
                visibleEvents.push(event);
            },
            componentHidden(event) {
                hiddenEvents.push(event);
            }
        };

        expect(component.isVisible()).toBe(true);
        expect(component.addComponentChangeListener(null)).toBe(false);
        expect(component.addComponentChangeListener(listener)).toBe(true);
        expect(component.addComponentChangeListener(listener)).toBe(false);

        expect(component.setVisible(true)).toBe(false);
        expect(component.setVisible(false)).toBe(true);
        expect(component.isVisible()).toBe(false);
        expect(component.setVisible(false)).toBe(false);
        expect(component.setVisible("truthy")).toBe(false);
        expect(component.setVisible(true)).toBe(true);
        expect(component.isVisible()).toBe(true);

        expect(hiddenEvents).toHaveLength(1);
        expect(hiddenEvents[0].getValue()).toBe(false);
        expect(visibleEvents).toHaveLength(1);
        expect(visibleEvents[0].getValue()).toBe(true);
        expect(component.removeComponentChangeListener(listener)).toBe(true);
        expect(component.removeComponentChangeListener(listener)).toBe(false);
    });

    it("allows component visibility listeners to subscribe to only one direction", () => {
        let component = new TestComponent();
        let visibleEvents = [];
        let listener = {
            componentVisible(event) {
                visibleEvents.push(event);
            }
        };

        component.addComponentChangeListener(listener);

        expect(() => component.setVisible(false)).not.toThrow();
        expect(component.setVisible(true)).toBe(true);
        expect(visibleEvents).toHaveLength(1);
    });

    it("reports top ancestor for leaf components in a container chain", () => {
        let root = new TestContainer();
        let nested = new TestContainer();
        let leaf = new TestComponent();

        root.add(nested);
        nested.add(leaf);

        expect(root.getTopAncestor()).toBe(root);
        expect(nested.getTopAncestor()).toBe(root);
        expect(leaf.getTopAncestor()).toBe(root);
    });

    it("allows clearing menus with null without treating null as an installed menu instance", () => {
        let component = new TestComponent();
        let menu = new TestContainer();

        expect(() => component.setMenu(null)).not.toThrow();
        expect(component.getMenu()).toBe(null);

        component.setMenu(menu);
        expect(component.getMenu()).toBe(menu);

        expect(() => component.setMenu(null)).not.toThrow();
        expect(component.getMenu()).toBe(null);
    });

    it("returns false when removing a detached child instead of throwing on non-empty containers", () => {
        let parent = new TestContainer();
        let child = new TestContainer();
        let detached = new TestContainer();
        parent.add(child);

        expect(parent.getChildComponents()).toHaveLength(1);
        expect(parent.removeComponent(detached)).toBe(false);
        expect(parent.getChildComponents()).toHaveLength(1);
        expect(parent.getChildComponents()[0]).toBe(child);
    });

    it("moves child ownership across containers through the canonical attach flow", () => {
        let firstParent = new TestContainer();
        let secondParent = new TestContainer();
        let child = new TestContainer();

        firstParent.add(child);
        expect(child.getParent()).toBe(firstParent);
        expect(firstParent.getChildComponents()).toHaveLength(1);

        secondParent.add(child);

        expect(child.getParent()).toBe(secondParent);
        expect(firstParent.getChildComponents()).toHaveLength(0);
        expect(secondParent.getChildComponents()).toHaveLength(1);
        expect(secondParent.getChildComponents()[0]).toBe(child);
    });

    it("moves child ownership by component identity when sibling ids match", () => {
        let firstParent = new TestContainer();
        let secondParent = new TestContainer();
        let firstChild = new TestContainer();
        let secondChild = new TestContainer();

        firstChild.setId("same-child-id");
        secondChild.setId("same-child-id");

        firstParent.add(firstChild);
        firstParent.add(secondChild);
        secondParent.add(secondChild);

        expect(firstParent.getChildComponents()).toEqual([firstChild]);
        expect(secondParent.getChildComponents()).toEqual([secondChild]);
        expect(firstChild.getParent()).toBe(firstParent);
        expect(secondChild.getParent()).toBe(secondParent);
    });

    it("propagates bus runtime services to already attached children", () => {
        let parent = new TestContainer();
        let child = new TestContainer();
        let bus = {id: "bus-a"};

        parent.add(child);
        parent.setBus(bus);

        expect(child.getBus()).toBe(bus);
    });

    it("inserts children by role-relative index through the canonical insertChild flow", () => {
        let parent = new SlottedTestContainer();
        let mainA = new TestContainer();
        let secondary = new TestContainer();
        let mainB = new TestContainer();
        let inserted = new TestContainer();

        parent.addTo("main", mainA);
        parent.addTo("secondary", secondary);
        parent.addTo("main", mainB);

        parent.insertChild(inserted, "main", 1);

        expect(parent.getChildrenInRole("main")).toEqual([mainA, inserted, mainB]);
        expect(parent.getChildComponents()).toEqual([mainA, secondary, inserted, mainB]);
        expect(inserted.getRole()).toBe("main");
    });

    it("reports role-relative child index independently of other role contents", () => {
        let parent = new SlottedTestContainer();
        let mainA = new TestContainer();
        let secondary = new TestContainer();
        let mainB = new TestContainer();

        parent.addTo("main", mainA);
        parent.addTo("secondary", secondary);
        parent.addTo("main", mainB);

        expect(parent.getChildIndexInRole(mainA, "main")).toBe(0);
        expect(parent.getChildIndexInRole(mainB, "main")).toBe(1);
        expect(parent.getChildIndexInRole(secondary, "secondary")).toBe(0);
        expect(parent.getChildIndexInRole(mainB, "secondary")).toBe(-1);
    });

    it("queries direct children by role-relative index without exposing backing storage", () => {
        let parent = new SlottedTestContainer();
        let mainA = new TestContainer();
        let secondary = new TestContainer();
        let mainB = new TestContainer();

        parent.addTo("main", mainA);
        parent.addTo("secondary", secondary);
        parent.addTo("main", mainB);

        expect(parent.getChildInRole("main")).toBe(mainA);
        expect(parent.getChildInRole("main", 1)).toBe(mainB);
        expect(parent.getChildInRole("secondary")).toBe(secondary);
        expect(parent.hasChildrenInRole("main")).toBe(true);
        expect(parent.hasChildrenInRole("missing")).toBe(false);
        expect(parent.getChildInRole("main", -1)).toBeNull();
        expect(parent.getChildInRole("main", 2)).toBeNull();
        expect(parent.getChildInRole("", 0)).toBeNull();
        expect(parent.getChildInRole("main", 0.5)).toBeNull();
    });

    it("queries direct children by canonical runtime target without hiding ambiguity", () => {
        let parent = new SlottedTestContainer();
        let alpha = new TestContainer();
        let beta = new TestContainer();
        let gamma = new TestContainer();

        alpha.setRuntimeContract({
            pluginId: "InspectorPanel",
            instanceId: "alphaInspector",
            room: "workspace.inspector.alpha"
        });
        beta.setRuntimeContract({
            pluginId: "InspectorPanel",
            instanceId: "betaInspector",
            room: "workspace.inspector.beta"
        });
        gamma.setRuntimeContract({
            pluginId: "ToolsPanel",
            instanceId: "gammaTools",
            room: "workspace.tools"
        });

        parent.addTo("right", alpha);
        parent.addTo("right", beta);
        parent.addTo("left", gamma);

        expect(parent.getChildrenByRuntimeTarget("InspectorPanel")).toEqual([alpha, beta]);
        expect(parent.getChildByRuntimeTarget("InspectorPanel")).toBeNull();
        expect(parent.getChildByRuntimeTarget({
            target: {
                pluginId: "InspectorPanel",
                instanceId: "alphaInspector"
            }
        })).toBe(alpha);
        expect(parent.getChildByRuntimeTarget({
            instanceId: "betaInspector"
        }, "right")).toBe(beta);
        expect(parent.getChildByRuntimeTarget({
            instanceId: "betaInspector"
        }, "left")).toBeNull();
        expect(parent.hasChildRuntimeTarget({
            pluginId: "ToolsPanel",
            instanceId: "gammaTools"
        })).toBe(true);
        expect(parent.hasChildRuntimeTarget({
            pluginId: "MissingPanel"
        })).toBe(false);
        expect(parent.getChildrenByRuntimeTarget(null)).toEqual([]);
        expect(() => parent.getChildrenByRuntimeTarget({
            target: {
                pluginId: "InspectorPanel"
            },
            pluginId: "InspectorPanel"
        })).toThrow("Plugin runtime target identity fields must agree");

        expect(parent.describeChildRuntimeTarget({
            pluginId: "InspectorPanel",
            instanceId: "alphaInspector"
        }, "right")).toEqual({
            status: "matched",
            target: {
                pluginId: "InspectorPanel",
                instanceId: "alphaInspector"
            },
            role: "right",
            matchCount: 1,
            matches: [{
                name: "Component",
                component: "TestContainer",
                configName: "TestContainer",
                role: "right",
                roleIndex: 0,
                runtimeTarget: {
                    pluginId: "InspectorPanel",
                    instanceId: "alphaInspector"
                }
            }]
        });

        expect(parent.describeChildRuntimeTarget("InspectorPanel", "right")).toMatchObject({
            status: "ambiguous",
            target: {
                pluginId: "InspectorPanel",
                instanceId: null
            },
            role: "right",
            matchCount: 2,
            matches: [{
                roleIndex: 0,
                runtimeTarget: {
                    pluginId: "InspectorPanel",
                    instanceId: "alphaInspector"
                }
            }, {
                roleIndex: 1,
                runtimeTarget: {
                    pluginId: "InspectorPanel",
                    instanceId: "betaInspector"
                }
            }]
        });

        expect(parent.describeChildRuntimeTarget({
            pluginId: "MissingPanel"
        })).toEqual({
            status: "missing",
            target: {
                pluginId: "MissingPanel",
                instanceId: null
            },
            role: null,
            matchCount: 0,
            matches: []
        });
        expect(parent.describeChildRuntimeTarget(null)).toEqual({
            status: "invalid",
            target: null,
            role: null,
            matchCount: 0,
            matches: []
        });
        expect(parent.describeChildRuntimeTarget({
            target: {
                pluginId: "InspectorPanel"
            },
            pluginId: "InspectorPanel"
        })).toMatchObject({
            status: "invalid",
            target: null,
            role: null,
            matchCount: 0,
            matches: [],
            error: "Plugin runtime target identity fields must agree"
        });
    });

    it("exposes child query snapshots without leaking the backing child storage", () => {
        let parent = new TestContainer();
        let first = new TestContainer();
        let second = new OtherTestContainer();

        parent.add(first);
        parent.add(second);

        let snapshot = parent.getChildComponents();
        snapshot.splice(0, 1);

        expect(parent.getChildComponents()).toHaveLength(2);
        expect(parent.getComponentCount).toBeUndefined();
        expect(parent.getComponents).toBeUndefined();
        expect(parent.getIndexOf).toBeUndefined();
        expect(parent.getComponent).toBeUndefined();
        expect(parent.getComponentAt).toBeUndefined();
        expect(parent.getChildrenByType).toBeUndefined();
        expect(parent.getChildRoleName).toBeUndefined();
        expect(parent.propagateBusToChildren).toBeUndefined();
        expect(parent.transformAll).toBeUndefined();
        expect(parent.insertChildsToDocument).toBeUndefined();
        expect(parent.removeChildsFromDocument).toBeUndefined();
        expect(parent.getChildConfigs).toBeUndefined();
        expect(parent.getLayoutManager).toBeUndefined();
        expect(parent.setLayoutManager).toBeUndefined();
        expect(parent.attachComponent).toBeUndefined();
        expect(parent.resolveComponentInsertIndex).toBeUndefined();
        expect(parent.getStateAccept).toBeUndefined();
        expect(parent.setStateAccept).toBeUndefined();
        expect(parent.getStateSubscribe).toBeUndefined();
        expect(parent.setStateSubscribe).toBeUndefined();
        expect(parent.getTemplate).toBeUndefined();
        expect(parent.setTemplate).toBeUndefined();
        expect(parent.containsPoint).toBeUndefined();
        expect(parent.getContextSupport).toBeUndefined();
        expect(parent.setHtml).toBeUndefined();
        expect(parent.isHtmlEmpty).toBeUndefined();
        expect(parent.installUI).toBeUndefined();
        expect(parent.uninstallUI).toBeUndefined();
        expect(parent.setDocumentInserted).toBeUndefined();
        expect(parent.fireInsertHtmlToDocument).toBeUndefined();
        expect(parent.fireRemoveHtmlFromDocument).toBeUndefined();
        expect(parent.removeComponentAt).toBeUndefined();
        expect(parent.removeComponentOf).toBeUndefined();
        expect(parent.getChildComponents()).toEqual([first, second]);
    });

    it("keeps draggable program ownership on the component instead of the UI", () => {
        let component = new TestComponent();
        let program = {name: "drag-program"};

        expect(component.getDraggableProgram()).toBe(null);
        expect(component.setDraggableProgram(program)).toBe(true);
        expect(component.getDraggableProgram()).toBe(program);
        expect(component.setDraggableProgram(program)).toBe(false);
        expect(component.setDraggableProgram(null)).toBe(true);
        expect(component.getDraggableProgram()).toBe(null);
    });

    it("describes component-level DnD draggable capabilities separately from runtime capabilities", () => {
        let component = new TestComponent();
        component.setName("CounterItem");
        component.setDraggableProgram({
            getName() {
                return "counter-item";
            },
            getDataTransferFormats() {
                return ["counter-item", "text/plain", "text/plain"];
            },
            usesPlatformGhost() {
                return false;
            }
        });

        expect(component.getCapabilityDeclarations()).toEqual([]);
        expect(component.getDndCapabilityDeclarations()).toEqual([{
            type: "draggable",
            componentName: "CounterItem",
            programName: "counter-item",
            formats: ["counter-item", "text/plain"],
            platformGhost: false
        }]);
    });

    it("describes container-level DnD dropzone capabilities by program name", () => {
        let container = new TestContainer();
        let firstProgram = {
            getAcceptable() {
                return ["CounterItem", "CounterItem", "native:files"];
            },
            getDirection() {
                return "vertical";
            },
            getThreshold() {
                return 0.4;
            }
        };
        let secondProgram = {
            getAcceptable() {
                return ["Tab"];
            },
            getDirection() {
                return "horizontal";
            },
            getThreshold() {
                return 0.2;
            }
        };

        container.setDropZoneProgram("tabs", secondProgram);
        container.setDropZoneProgram("counter", firstProgram);

        expect(container.getDropZoneProgramNames()).toEqual(["counter", "tabs"]);
        expect(container.getDndCapabilityDeclarations()).toEqual([{
            type: "dropzone",
            programName: "counter",
            accepts: ["CounterItem", "native:files"],
            direction: "vertical",
            threshold: 0.4
        }, {
            type: "dropzone",
            programName: "tabs",
            accepts: ["Tab"],
            direction: "horizontal",
            threshold: 0.2
        }]);
    });

    it("sends runtime intents through canonical target metadata", () => {
        let component = new TestComponent();
        let sentMessages = [];
        let sender = {
            sendMessage(message) {
                sentMessages.push(message);
            }
        };
        let createJobMessage = (name, meta, options = {}) => ({
            type: "job",
            name: name,
            body: {
                meta: meta,
                room: options.room
            }
        });

        component.setRuntimeIdentity({
            pluginId: "TestPlugin",
            instanceId: "testPlugin",
            room: "test.room"
        });
        component.setSender(sender);

        expect(component.requestRuntimeIntent("TEST_COMMAND", {
            value: 1,
            nested: {flag: true},
            target: {pluginId: "Wrong"}
        }, createJobMessage)).toBe(true);

        expect(sentMessages).toEqual([{
            type: "job",
            name: "TEST_COMMAND",
            body: {
                meta: {
                    value: 1,
                    nested: {flag: true},
                    target: {
                        pluginId: "TestPlugin",
                        instanceId: "testPlugin"
                    }
                },
                room: "test.room"
            }
        }]);
    });

    it("falls back locally when runtime intent cannot be sent", () => {
        let component = new TestComponent();
        let calls = 0;
        let createJobMessage = () => ({});

        component.setName(null);

        expect(component.requestRuntimeIntent("TEST_COMMAND", {}, createJobMessage, () => {
            calls++;
            return "local";
        })).toBe("local");
        expect(calls).toBe(1);
    });

    it("sends ordinary runtime commands without component-local job factories", () => {
        let component = new TestComponent();
        let sentMessages = [];
        let sender = {
            sendMessage(message) {
                sentMessages.push(message);
            }
        };

        component.setRuntimeIdentity({
            pluginId: "TestPlugin",
            instanceId: "testPlugin",
            room: "test.room"
        });
        component.setSender(sender);

        expect(component.requestRuntimeCommand("TEST_COMMAND", {
            value: 1,
            target: {pluginId: "Wrong"}
        }, () => false, {
            priority: 4
        })).toBe(true);

        expect(sentMessages).toEqual([{
            head: "job",
            body: {
                name: "TEST_COMMAND",
                priority: 4,
                meta: {
                    value: 1,
                    target: {
                        pluginId: "TestPlugin",
                        instanceId: "testPlugin"
                    }
                },
                family: "command",
                room: "test.room",
                semantic: "semantic",
                transient: false
            }
        }]);
    });

    it("sends runtime commands to an explicit target for cooperating components", () => {
        let component = new TestComponent();
        let sentMessages = [];
        let sender = {
            sendMessage(message) {
                sentMessages.push(message);
            }
        };

        component.setRuntimeIdentity({
            pluginId: "SettingsPanel",
            instanceId: "settingsPanel",
            room: "workspace.settings"
        });
        component.setSender(sender);

        expect(component.requestRuntimeCommandToTarget("PATCH_TARGET", {
            pluginId: "HtmlSurface",
            instanceId: "preview"
        }, {
            value: "feature-list",
            target: {
                pluginId: "Wrong"
            }
        }, () => false, {
            priority: 6
        })).toBe(true);

        expect(sentMessages).toEqual([{
            head: "job",
            body: {
                name: "PATCH_TARGET",
                priority: 6,
                meta: {
                    value: "feature-list",
                    target: {
                        pluginId: "HtmlSurface",
                        instanceId: "preview"
                    }
                },
                family: "command",
                room: "workspace.settings",
                semantic: "semantic",
                transient: false
            }
        }]);
    });

    it("publishes runtime facts without command target metadata", () => {
        let component = new TestComponent();
        let sentMessages = [];
        let sender = {
            sendMessage(message) {
                sentMessages.push(message);
            }
        };
        let createJobMessage = (name, meta, options = {}) => ({
            type: "job",
            name: name,
            body: {
                meta: meta,
                room: options.room,
                priority: options.priority
            }
        });

        component.setRuntimeIdentity({
            pluginId: "TestPlugin",
            instanceId: "testPlugin",
            room: "test.room"
        });
        component.setSender(sender);

        expect(component.publishRuntimeFact("TEST_FACT", {
            value: 1
        }, createJobMessage, {
            priority: 3
        })).toBe(true);

        expect(sentMessages).toEqual([{
            type: "job",
            name: "TEST_FACT",
            body: {
                meta: {
                    value: 1
                },
                room: "test.room",
                priority: 3
            }
        }]);
    });

    it("publishes ordinary runtime facts without component-local job factories", () => {
        let component = new TestComponent();
        let sentMessages = [];
        let sender = {
            sendMessage(message) {
                sentMessages.push(message);
            }
        };

        component.setRuntimeIdentity({
            pluginId: "TestPlugin",
            instanceId: "testPlugin",
            room: "test.room"
        });
        component.setSender(sender);

        expect(component.publishRuntimeFact("TEST_FACT", {
            value: 1,
            target: {pluginId: "Wrong"}
        }, {
            priority: 5
        })).toBe(true);

        expect(sentMessages).toEqual([{
            head: "job",
            body: {
                name: "TEST_FACT",
                priority: 5,
                meta: {
                    value: 1,
                    target: {
                        pluginId: "Wrong"
                    }
                },
                family: "fact",
                room: "test.room",
                semantic: "semantic",
                transient: false
            }
        }]);
    });

    it("stores drop-zone programs by explicit template program name", () => {
        let container = new TestContainer();
        let firstProgram = {name: "first"};
        let secondProgram = {name: "second"};

        expect(container.getDropZoneProgram("slots")).toBe(null);
        expect(container.setDropZoneProgram("", firstProgram)).toBe(false);
        expect(container.setDropZoneProgram("slots", firstProgram)).toBe(true);
        expect(container.getDropZoneProgram("slots")).toBe(firstProgram);
        expect(container.setDropZoneProgram("slots", firstProgram)).toBe(false);
        expect(container.setDropZoneProgram("slots", secondProgram)).toBe(true);
        expect(container.getDropZoneProgram("slots")).toBe(secondProgram);
        expect(container.setDropZoneProgram("slots", null)).toBe(true);
        expect(container.getDropZoneProgram("slots")).toBe(null);
    });

    it("moves an existing child by role-relative index without moving other roles", () => {
        let parent = new SlottedTestContainer();
        let mainA = new TestContainer();
        let secondary = new TestContainer();
        let mainB = new TestContainer();
        let mainC = new TestContainer();

        parent.addTo("main", mainA);
        parent.addTo("secondary", secondary);
        parent.addTo("main", mainB);
        parent.addTo("main", mainC);

        expect(parent.moveChildToRoleIndex(mainA, "main", 2)).toBe(true);

        expect(parent.getChildrenInRole("main")).toEqual([mainB, mainC, mainA]);
        expect(parent.getChildComponents()).toEqual([mainB, secondary, mainC, mainA]);
    });

    it("rejects invalid role-relative child moves", () => {
        let parent = new SlottedTestContainer();
        let otherParent = new SlottedTestContainer();
        let mainA = new TestContainer();
        let secondary = new TestContainer();
        let detached = new TestContainer();

        parent.addTo("main", mainA);
        parent.addTo("secondary", secondary);

        expect(parent.moveChildToRoleIndex(detached, "main", 0)).toBe(false);
        expect(otherParent.moveChildToRoleIndex(mainA, "main", 0)).toBe(false);
        expect(parent.moveChildToRoleIndex(mainA, "secondary", 0)).toBe(false);
        expect(parent.moveChildToRoleIndex(mainA, "main", -1)).toBe(false);
        expect(parent.moveChildToRoleIndex(mainA, "main", 1)).toBe(false);
        expect(parent.getChildrenInRole("main")).toEqual([mainA]);
        expect(parent.getChildrenInRole("secondary")).toEqual([secondary]);
    });

    it("transfers a child to another role by role-relative insertion index", () => {
        let parent = new SlottedTestContainer();
        let mainA = new TestContainer();
        let mainB = new TestContainer();
        let secondaryA = new TestContainer();
        let secondaryB = new TestContainer();

        parent.addTo("main", mainA);
        parent.addTo("secondary", secondaryA);
        parent.addTo("main", mainB);
        parent.addTo("secondary", secondaryB);

        expect(parent.transferChildToRoleIndex(mainB, "secondary", 1)).toBe(true);

        expect(mainB.getRole()).toBe("secondary");
        expect(parent.getChildrenInRole("main")).toEqual([mainA]);
        expect(parent.getChildrenInRole("secondary")).toEqual([secondaryA, mainB, secondaryB]);
        expect(parent.getChildComponents()).toEqual([mainA, secondaryA, mainB, secondaryB]);
    });

    it("rejects invalid same-container role transfers", () => {
        let parent = new SlottedTestContainer();
        let otherParent = new SlottedTestContainer();
        let mainA = new TestContainer();
        let secondary = new TestContainer();
        let detached = new TestContainer();

        parent.addTo("main", mainA);
        parent.addTo("secondary", secondary);

        expect(parent.transferChildToRoleIndex(detached, "secondary", 0)).toBe(false);
        expect(otherParent.transferChildToRoleIndex(mainA, "secondary", 0)).toBe(false);
        expect(parent.transferChildToRoleIndex(mainA, "secondary", -1)).toBe(false);
        expect(parent.transferChildToRoleIndex(mainA, "secondary", 2)).toBe(false);
        expect(parent.transferChildToRoleIndex(mainA, "", 0)).toBe(true);
        expect(parent.getChildrenInRole("main")).toEqual([mainA]);
        expect(parent.getChildrenInRole("secondary")).toEqual([secondary]);
    });

    it("falls back to role-relative insert ordering when roles differ", () => {
        let parent = new SlottedTestContainer();
        let first = new TestContainer();
        let second = new TestContainer();
        let inserted = new TestContainer();

        parent.add(first);
        parent.add(second);

        expect(first.getRole()).toBe("main");
        expect(second.getRole()).toBe("main");

        parent.insertChild(inserted, "main", 1);

        expect(parent.getChildComponents()).toEqual([first, inserted, second]);
        expect(inserted.getRole()).toBe("main");
    });

});
