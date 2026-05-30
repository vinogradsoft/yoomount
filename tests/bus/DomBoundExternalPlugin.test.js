// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import DomBoundExternalPlugin, {
    createExternalRuntimeMessage
} from "../../src/bus/DomBoundExternalPlugin.js";

class ProbeDomPlugin extends DomBoundExternalPlugin {

    constructor(options = {}) {
        super({
            pluginId: "ProbeDomPlugin",
            title: "Probe DOM Plugin",
            html: "<section></section>",
            instanceId: "probe-dom-plugin",
            ...options
        });
        this.calls = [];
    }

    onMount(element) {
        this.calls.push(["mount", element.id]);
        return true;
    }

    onUnmount(element) {
        this.calls.push(["unmount", element != null ? element.id : null]);
        return true;
    }

    onLayout(element) {
        this.calls.push(["layout", element != null ? element.id : null]);
        return true;
    }

    onVisible() {
        this.calls.push(["visible"]);
    }

    onHidden() {
        this.calls.push(["hidden"]);
    }

    onOwnerContextChanged(event, context) {
        this.calls.push([
            "owner-context",
            context != null && context.ownerContext != null ? context.ownerContext.tabId : null
        ]);
    }
}

describe("DomBoundExternalPlugin", () => {

    it("requires an explicit plugin id", () => {
        expect(() => new DomBoundExternalPlugin()).toThrow(
            "DomBoundExternalPlugin requires a non-empty pluginId."
        );
    });

    it("mounts only when the host element is connected and unmounts on DOM removal", () => {
        let plugin = new ProbeDomPlugin();
        let element = document.createElement("section");
        element.id = "host-a";
        let context = {
            element: element
        };

        plugin.init({}, context);
        expect(plugin.mounted).toBe(false);
        expect(plugin.calls).toEqual([]);

        document.body.append(element);
        plugin.onEventListeners({}, context);

        expect(plugin.mounted).toBe(true);
        expect(plugin.mountedElement).toBe(element);
        expect(plugin.calls).toEqual([
            ["mount", "host-a"],
            ["layout", "host-a"]
        ]);

        plugin.offEventListeners();
        expect(plugin.mounted).toBe(false);
        expect(plugin.mountedElement).toBe(null);
        expect(plugin.calls).toEqual([
            ["mount", "host-a"],
            ["layout", "host-a"],
            ["unmount", "host-a"]
        ]);

        element.remove();
    });

    it("uses visible/hidden/layout hooks without remounting a retained host", () => {
        let plugin = new ProbeDomPlugin();
        let element = document.createElement("section");
        element.id = "host-retained";
        document.body.append(element);

        plugin.onEventListeners({}, {
            element: element
        });
        plugin.calls = [];

        plugin.componentHidden(null, {
            element: element
        });
        plugin.componentVisible(null, {
            element: element
        });
        plugin.componentLayoutChanged(null, {
            element: element
        });

        expect(plugin.calls).toEqual([
            ["hidden"],
            ["layout", "host-retained"],
            ["layout", "host-retained"],
            ["visible"],
            ["layout", "host-retained"],
            ["layout", "host-retained"],
            ["layout", "host-retained"]
        ]);
        expect(plugin.mountedElement).toBe(element);

        element.remove();
    });

    it("remounts when the DOM root changes", () => {
        let plugin = new ProbeDomPlugin();
        let first = document.createElement("section");
        let second = document.createElement("section");
        first.id = "host-first";
        second.id = "host-second";
        document.body.append(first, second);

        plugin.onEventListeners({}, {
            element: first
        });
        plugin.calls = [];

        plugin.componentLayoutChanged(null, {
            element: second
        });

        expect(plugin.calls).toEqual([
            ["unmount", "host-first"],
            ["mount", "host-second"],
            ["layout", "host-second"],
            ["layout", "host-second"]
        ]);
        expect(plugin.mountedElement).toBe(second);

        first.remove();
        second.remove();
    });

    it("sends canonical runtime envelopes through plugin sender or host context fallback", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let contextSender = {
            sendMessage: vi.fn()
        };
        let plugin = new ProbeDomPlugin();

        expect(createExternalRuntimeMessage("PROBE_READY", {
            ok: true
        })).toEqual({
            head: "job",
            body: {
                name: "PROBE_READY",
                meta: {
                    ok: true
                }
            }
        });

        plugin.updateLifecycleContext(null, {
            sendMessage: contextSender.sendMessage
        });
        expect(plugin.send("PROBE_CONTEXT", {
            value: 1
        })).toBe(true);
        expect(contextSender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "PROBE_CONTEXT",
                meta: {
                    value: 1
                }
            }
        });

        plugin.setSender(sender);
        expect(plugin.send("PROBE_SENDER", {
            value: 2
        })).toBe(true);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "PROBE_SENDER",
                meta: {
                    value: 2
                }
            }
        });
    });

    it("updates lifecycle context when owner context changes", () => {
        let plugin = new ProbeDomPlugin();

        plugin.ownerContextChanged(null, {
            ownerContext: {
                tabId: "markdown-readme"
            }
        });

        expect(plugin.context).toEqual({
            ownerContext: {
                tabId: "markdown-readme"
            }
        });
        expect(plugin.calls).toEqual([
            ["owner-context", "markdown-readme"]
        ]);
    });

});
