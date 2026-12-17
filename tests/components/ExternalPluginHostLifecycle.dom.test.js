// @vitest-environment jsdom

import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import ExternalPluginHost from "../../src/components/ExternalPluginHost.js";
import Bus from "../../src/bus/Bus.js";
import DomBoundExternalPlugin, {createExternalRuntimeMessage} from "../../src/bus/DomBoundExternalPlugin.js";
import {createRuntimeJobMessage} from "../../src/bus/RuntimeMessageNames.js";

let bus;
let host;
let hooks;
let received;

beforeEach(() => {
    vi.useFakeTimers();
    bus = new Bus();
    host = new ExternalPluginHost();
    host.setBus(bus);
    hooks = [];
    received = [];
});

afterEach(() => {
    host.clearTarget();
    host.removeFromDocument();
    document.body.innerHTML = "";
    bus.getQueueTransport().dispose();
    vi.clearAllTimers();
    vi.useRealTimers();
});

function probe(pluginId, instanceId = pluginId, markup = pluginId) {
    class Probe extends DomBoundExternalPlugin {
        record(hook, context) {
            hooks.push({hook, plugin: this.getName(), target: context.target,
                element: context.element?.dataset.plugin, connected: context.element?.isConnected});
        }
        onInit(component, context) { this.record("init", context); }
        onMount(element, context) { this.record("mount", context); }
        onUnmount(element, context) { this.record("unmount", context); }
        onTerminate(component, context) { this.record("terminate", context); }
    }
    return new Probe({
        pluginId, instanceId, room: "test.host",
        html: '<section data-plugin="' + markup + '"><input value="initial"></section>',
        transport: {
            accept: {HOST_COMMAND: {family: "command", semantic: "semantic"}},
            subscribe: {HOST_FACT: {family: "fact", semantic: "semantic"}}
        },
        handlers: {
            accept: {HOST_COMMAND: () => received.push(pluginId + ":command")},
            subscribe: {HOST_FACT: () => received.push(pluginId + ":fact")}
        }
    });
}

function mount(plugin) {
    host.setTarget(plugin.getTargetMeta());
    document.body.append(host.getHtml().get());
    host.insertToDocument();
}

describe("external plugin replacement lifecycle", () => {
    it("keeps a hidden detach host unbound when its runtime profile changes until shown", async () => {
        let plugin = probe("A");
        bus.registerPlugin(plugin);
        mount(plugin);
        await vi.runAllTimersAsync();
        host.setVisible(false);
        await vi.runAllTimersAsync();
        let hookCount = hooks.length;

        expect(host.setHostedRuntimeProfile("dom-bound")).toBe(true);
        await vi.runAllTimersAsync();
        expect(host.isHostedPluginBound()).toBe(false);
        expect(plugin.mounted).toBe(false);
        expect(hooks).toHaveLength(hookCount);
        expect(bus.getPluginRuntimeCoordinator().isAcceptingMessages(plugin)).toBe(false);
        expect(bus.getPluginRuntimeCoordinator().areSubscriptionsEnabled(plugin)).toBe(false);

        host.setHostedRuntimeProfile("always-active");
        await vi.runAllTimersAsync();
        expect(host.isHostedPluginBound()).toBe(false);
        expect(hooks).toHaveLength(hookCount);
        host.setVisible(true);
        await vi.runAllTimersAsync();
        expect(host.pluginContainer.getRuntimeProfile()).toBe("always-active");
        expect(plugin.mounted).toBe(true);
        expect(hooks.filter(event => event.hook === "mount")).toHaveLength(2);
        host.setHostedRuntimeProfile("dom-bound");
        await vi.runAllTimersAsync();
        expect(hooks.filter(event => event.hook === "mount")).toHaveLength(2);
    });

    it("updates a retained hidden runtime policy without showing or remounting its container", async () => {
        let plugin = probe("A");
        bus.registerPlugin(plugin);
        host.setHiddenBindingMode("keep-bound");
        mount(plugin);
        await vi.runAllTimersAsync();
        let element = host.getHostedPluginElement();
        element.querySelector("input").value = "edited";
        host.setVisible(false);
        await vi.runAllTimersAsync();
        let hookCount = hooks.length;
        let runtime = bus.getPluginRuntimeCoordinator();

        for (let [profile, active] of [["always-active", true], ["panel-docked", true],
            ["tab-active", false], ["popup-ephemeral", false], ["dom-bound", false]]) {
            host.setHostedRuntimeProfile(profile);
            await vi.runAllTimersAsync();
            expect(host.isHostedPluginBound()).toBe(true);
            expect(host.pluginContainer.isVisible()).toBe(false);
            expect(host.getHostedPluginElement()).toBe(element);
            expect(element.querySelector("input").value).toBe("edited");
            expect(hooks).toHaveLength(hookCount);
            expect(runtime.isAcceptingMessages(plugin)).toBe(active);
            expect(runtime.areSubscriptionsEnabled(plugin)).toBe(active);
        }
        host.setVisible(true);
        await vi.runAllTimersAsync();
        expect(host.getHostedPluginElement()).toBe(element);
        expect(runtime.isAcceptingMessages(plugin)).toBe(true);
    });

    it("replaces DOM and finishes the old target before initializing the new one", () => {
        let a = probe("A"), b = probe("B");
        bus.registerPlugin(a); bus.registerPlugin(b);
        mount(a);
        let rootA = host.getHostedPluginElement();

        host.setTarget(b.getTargetMeta());

        expect(rootA.isConnected).toBe(false);
        expect(host.getHostedPluginElement().dataset.plugin).toBe("B");
        expect(b.mountedElement).toBe(host.getHostedPluginElement());
        expect(a.mounted).toBe(false);
        expect(hooks.map(({hook, plugin}) => plugin + ":" + hook)).toEqual([
            "A:init", "A:mount", "A:unmount", "A:terminate", "B:init", "B:mount"
        ]);
        expect(hooks.filter(event => event.plugin === "A").every(event => event.target.pluginId === "A")).toBe(true);
        expect(hooks.filter(event => event.plugin === "B").every(event => event.element === "B")).toBe(true);

        let rootB = host.getHostedPluginElement();
        rootB.querySelector("input").value = "edited";
        host.setTarget(b.getTargetMeta());
        expect(host.getHostedPluginElement()).toBe(rootB);
        expect(rootB.querySelector("input").value).toBe("edited");
        expect(hooks.filter(event => event.hook === "mount")).toHaveLength(2);

        host.setTarget(a.getTargetMeta());
        expect(rootB.isConnected).toBe(false);
        expect(host.getHostedPluginElement().dataset.plugin).toBe("A");
    });

    it("routes commands and facts to the new mounted instance and disables the old one", async () => {
        let a = probe("A"), b = probe("B");
        bus.registerPlugin(a); bus.registerPlugin(b);
        bus.getSender().sendMessage(createRuntimeJobMessage("SESSION_END", {
            sessionId: "loaded", history: [a, b].map(plugin => ({target: plugin.getTargetMeta()}))
        }));
        await vi.runAllTimersAsync();
        mount(a);
        await vi.runAllTimersAsync();
        host.setTarget(b.getTargetMeta());
        await vi.runAllTimersAsync();

        let runtime = bus.getPluginRuntimeCoordinator();
        expect(runtime.isAcceptingMessages(a)).toBe(false);
        expect(runtime.areSubscriptionsEnabled(a)).toBe(false);
        expect(runtime.isAcceptingMessages(b)).toBe(true);
        expect(runtime.areSubscriptionsEnabled(b)).toBe(true);
        for (let plugin of [a, b]) {
            bus.getSender().sendMessage(createExternalRuntimeMessage("HOST_COMMAND", {target: plugin.getTargetMeta()}, {
                room: "test.host", family: "command", semantic: "semantic"
            }));
        }
        bus.getSender().sendMessage(createExternalRuntimeMessage("HOST_FACT", {}, {
            room: "test.host", family: "fact", semantic: "semantic"
        }));
        await vi.runAllTimersAsync();
        expect(received).toEqual(["B:command", "B:fact"]);
    });

    it("replaces a registered instance even when its target identity is unchanged", async () => {
        let original = probe("A", "a", "original");
        bus.registerPlugin(original);
        mount(original);
        await vi.runAllTimersAsync();
        let oldRoot = host.getHostedPluginElement();
        let replacement = probe("A", "a", "replacement");
        bus.updatePlugin(replacement);

        host.bindTarget();
        await vi.runAllTimersAsync();

        expect(original.mounted).toBe(false);
        expect(oldRoot.isConnected).toBe(false);
        expect(replacement.mountedElement).toBe(host.getHostedPluginElement());
        expect(replacement.mountedElement.dataset.plugin).toBe("replacement");
        expect(bus.getPluginRuntimeCoordinator().isAcceptingMessages(replacement)).toBe(true);
        expect(bus.getPluginRuntimeCoordinator().areSubscriptionsEnabled(replacement)).toBe(true);
        expect(hooks.filter(event => event.hook === "terminate")).toHaveLength(1);
    });

    it("keeps the old target in teardown context when clearing or deferring a replacement", () => {
        let a = probe("A");
        bus.registerPlugin(a);
        mount(a);
        host.clearTarget();
        expect(hooks.find(event => event.hook === "terminate").target).toEqual(a.getTargetMeta());
        expect(host.getHostedPluginElement()).toBe(null);

        host.setTarget(a.getTargetMeta());
        host.setTarget({pluginId: "Missing", instanceId: "missing"});
        expect(hooks.filter(event => event.hook === "terminate").at(-1).target).toEqual(a.getTargetMeta());
        expect(host.getHostedPluginElement()).toBe(null);
    });
});
