// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from "vitest";
import * as Yoomount from "../../src/Yoomount.js";
import manifest from "../../examples/lazy-plugin/route.manifest.js";
import pluginSource from "../../examples/lazy-plugin/route.js?raw";
import guide from "../../docs/guides/lazy-plugin.md?raw";

const snippets = [...guide.matchAll(/```js\n([\s\S]+?)\n```/g)].map(match => match[1]);
const target = {pluginId: "RoutePlanner", instanceId: "trail"};

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete window.RoutePlanner;
    document.querySelectorAll('script[src$="/route.js"]').forEach(script => script.remove());
});

describe("lazy route plugin", () => {
    it("keeps the documented runtime and message policies in sync with the manifest", () => {
        const settings = new Function(snippets[0] + "\nreturn {runtime, transport};")();
        expect(manifest).toMatchObject(settings);
    });

    it("accepts more commands while the real script is outstanding, even without a worker or demo pause", async () => {
        vi.useFakeTimers();
        const bootstrap = new Yoomount.bootstrap.PlatformBootstrap();
        const {bus, frame} = await bootstrap.start({
            plugins: {
                catalog: [{
                    pluginId: target.pluginId, manifest,
                    self: {src: "/route.js", type: "text/javascript"}
                }],
                assembly: [{target, activation: {eager: false}}]
            }
        });
        const queue = bus.getQueueTransport();
        const deferred = bus.getDeferredPluginRuntime();
        const received = [];
        queue.addEventListener("message", ({data}) => {
            if (data.name === "WAYPOINT_ADDED") received.push(data.meta);
        });
        try {
            await vi.runAllTimersAsync();
            expect(deferred.getByInstanceId("trail").definitionState).toBe("deferred");
            expect(document.querySelector('script[src$="/route.js"]')).toBeNull();

            const log = {log: vi.fn(), table: vi.fn()};
            const inspect = new Function("target", "bus", "console", snippets[3] + "\nreturn inspect;")(target, bus, log);
            const add = new Function("Yoomount", "target", "bus", snippets[2] + "\nreturn addPoint;")(Yoomount, target, bus);
            await vi.runAllTimersAsync();
            const script = document.querySelector('script[src$="/route.js"]');
            expect(script).not.toBeNull();
            expect(log.log).toHaveBeenCalledWith("activating", 2);
            add("pass", 315, 172);
            await vi.runAllTimersAsync();
            expect(deferred.getBufferedMessages(target).map(({meta}) => meta.point.id))
                .toEqual(["camp", "spring", "pass"]);
            expect(received).toHaveLength(0);
            expect(document.querySelectorAll('script[src$="/route.js"]')).toHaveLength(1);

            // jsdom does not fetch external scripts. Complete the pending request with the example file.
            new Function("window", "Yoomount", pluginSource)(window, Yoomount);
            const factory = vi.spyOn(window.RoutePlanner, "createPlugin");
            script.dispatchEvent(new Event("load"));
            await vi.runAllTimersAsync();
            expect(log.log).toHaveBeenLastCalledWith("active", 0);
            deferred.unsubscribe(inspect);
            expect(received.map(({meters}) => meters)).toEqual([0, 1600, 3160]);
            add("peak", 459, 64);
            await vi.runAllTimersAsync();
            expect(received[3].meters).toBe(4960);
            expect(received[3].points.map(point => point.id)).toEqual(["camp", "spring", "pass", "peak"]);
            expect(received[0].points).toHaveLength(1);
            expect(factory).toHaveBeenCalledTimes(1);
            expect(bus.getDispatchErrorLog()).toEqual([]);
        } finally {
            frame.setVisible(false);
            frame.getUI().uninstallUI(frame);
            queue.dispose();
        }
    });

    it("pauses only the registration of the example instance and resumes it once", async () => {
        vi.stubGlobal("Yoomount", Yoomount);
        const {PausableQueue} = await import("../../examples/lazy-plugin/pause.js");
        const send = vi.spyOn(Yoomount.bus.WorkerQueueTransport.prototype, "postMessage").mockImplementation(() => {});
        vi.useFakeTimers();
        const pause = document.createElement("input");
        pause.checked = true;
        const skip = document.createElement("button");
        const queue = new PausableQueue("/queue-worker.js", target, pause, skip);
        const registration = Yoomount.bus.createRuntimeJobMessage(Yoomount.bus.REGISTER_PLUGIN, {target});
        const command = Yoomount.bus.createJobMessage("ADD_WAYPOINT", {meta: {target}});
        queue.postMessage(registration);
        queue.postMessage(command);
        expect(send.mock.calls).toEqual([[command]]);
        vi.advanceTimersByTime(5000);
        expect(send.mock.calls).toEqual([[command], [registration]]);
        expect(skip.hidden).toBe(true);
        skip.click();
        expect(send).toHaveBeenCalledTimes(2);
    });
});
