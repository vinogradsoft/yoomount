import {describe, expect, it, vi} from "vitest";
import ClassicScriptPluginLoadStrategy from "../../src/bus/ClassicScriptPluginLoadStrategy.js";

function registration(instanceId, src = "/plugin.js") {
    return {meta: {
        target: {pluginId: "Editor", instanceId},
        self: {src},
        dependency: {css: [{href: "/editor.css"}]}
    }};
}

function setup() {
    const assets = {
        append: vi.fn(() => ({})), appendAll: vi.fn(),
        remove: vi.fn(), removeAll: vi.fn()
    };
    const resolver = {resolve: vi.fn().mockReturnValue({createPlugin: vi.fn()})};
    const strategy = new ClassicScriptPluginLoadStrategy(assets, resolver);
    return {assets, resolver, strategy, loaded: vi.fn(), failed: vi.fn()};
}

describe("ClassicScriptPluginLoadStrategy", () => {
    it("executes one script for concurrent and later views, preserving each registration", async () => {
        const {assets, strategy, loaded, failed} = setup();
        const left = registration("left");
        const right = registration("right");
        const bottom = registration("bottom");
        const script = strategy.load(left, loaded, failed);
        expect(strategy.load(right, loaded, failed)).toBe(script);
        expect(loaded).not.toHaveBeenCalled();
        script.onload({type: "load"});
        await Promise.resolve();
        strategy.clear(script);
        expect(strategy.load(bottom, loaded, failed)).toBe(script);
        await Promise.resolve();
        expect(assets.append).toHaveBeenCalledTimes(1);
        expect(assets.appendAll).toHaveBeenCalledTimes(1);
        expect(loaded.mock.calls.map(call => call[1])).toEqual([left, right, bottom]);
        expect(failed).not.toHaveBeenCalled();
    });

    it("reports failures to every waiter and allows a retry", async () => {
        const {strategy, loaded, failed} = setup();
        const first = strategy.load(registration("left"), loaded, failed);
        strategy.load(registration("right"), loaded, failed);
        first.onerror({type: "error"});
        await Promise.resolve();
        expect(failed).toHaveBeenCalledTimes(2);
        expect(loaded).not.toHaveBeenCalled();
        expect(strategy.load(registration("left"), loaded, failed)).not.toBe(first);
    });

    it("respects reloads, changed descriptors and a missing entry point", async () => {
        const {strategy, resolver, loaded, failed} = setup();
        const view = registration("view");
        const first = strategy.load(view, loaded, failed);
        first.onload({type: "load"});
        await Promise.resolve();
        const second = strategy.reload(view, loaded, failed);
        expect(second).not.toBe(first);
        second.onload({type: "load"});
        await Promise.resolve();
        resolver.resolve.mockReturnValue(null);
        const third = strategy.load(view, loaded, failed);
        expect(third).not.toBe(second);
        expect(strategy.load(registration("view", "/other.js"), loaded, failed)).not.toBe(third);
    });
});
