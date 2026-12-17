// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {app, components, theme} from "../../src/Yoomount.js";
import manifest from "../../examples/custom-plugin/counter.manifest.js";
import {scopeOf} from "../../src/components/ui/EditorScope.js";

const meter = value => ({component: "ProgressBar", role: "center", state: {value}});
const config = value => ({layout: {children: [meter(value)]}});
const template = tag => ({
    html: `<${tag} data-ym-role="progress-bar-root"><div data-ym-role="progress-bar-track">
        <div data-ym-role="progress-bar-value"></div></div><span data-ym-role="progress-bar-label"></span></${tag}>`,
    roles: {track: '[data-ym-role="progress-bar-track"]', value: '[data-ym-role="progress-bar-value"]',
        label: '[data-ym-role="progress-bar-label"]'}
});

beforeEach(() => {
    document.body.innerHTML = '<main><section id="left"><p>Keep this</p></section><section id="right"></section></main>';
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.replaceChildren();
});

describe("editor lifetime", () => {
    it("releases closed tabs and their content before the editor itself is destroyed", async () => {
        const editor = await app.mount("#left", {layout: {children: [{component: "TabbedPane", role: "center"}]}});
        const [pane] = editor.frame.getChildComponents();
        const scope = scopeOf(editor.bus);
        const count = () => [scope.components.size, editor.theme.listeners.size,
            theme.ThemeManager.getInstance().listeners.size, editor.bus.getPluginInstanceRegistry().getInstances().length];
        const before = count();
        try {
            for (let index = 0; index < 20; index++) {
                const contextId = "doc-" + index;
                const content = new components.Slider();
                content.setRuntimeIdentity({pluginId: "Zoom", instanceId: contextId});
                pane.openContext({contextId, content});
                const tab = pane.getTabContainer().getTabById(contextId);
                expect(scopeOf(content)).toBe(scope);
                expect(content.getSender()).toBeTruthy();
                expect(pane.closeContext(contextId)).toBe(true);
                expect(scopeOf(content)).toBeUndefined();
                expect(scopeOf(tab)).toBeUndefined();
                expect(content.getSender()).toBeNull();
                expect(count()).toEqual(before);
            }
        } finally {
            editor.destroy();
        }
    });

    it("can reattach a removed subtree to a different editor with its own theme and command routes", async () => {
        const left = await app.mount("#left", {layout: {children: [{
            component: "TopBar", role: "top", children: [
                {component: "ProgressBar", role: "controls", state: {value: 30}},
                {component: "Slider", role: "controls", runtime: {pluginId: "Zoom", instanceId: "leftZoom"}}
            ]
        }]}, theme: {templates: {ProgressBar: template("article")}}});
        const right = await app.mount("#right", {});
        try {
            const [bar] = left.frame.getChildComponents();
            const [label, zoom] = bar.getChildComponents();
            expect(label.getHtml().get().tagName).toBe("ARTICLE");
            left.frame.removeComponent(bar);
            expect(scopeOf(label)).toBeUndefined();
            expect(zoom.getSender()).toBeNull();
            right.frame.addTo("top", bar);
            expect(label.getHtml().get().tagName).not.toBe("ARTICLE");
            expect(scopeOf(zoom)).toBe(scopeOf(right.bus));
            expect(zoom.getSender().getBus()).toBe(right.bus);
            left.destroy();
            expect(zoom.requestSetValue(47)).toBe(true);
            await vi.waitFor(() => expect(zoom.getValue()).toBe(47));
            const more = new components.Slider();
            more.setRuntimeIdentity({pluginId: "Extra", instanceId: "more"});
            bar.addTo("controls", more);
            expect(more.getSender().getBus()).toBe(right.bus);
            bar.removeComponent(more);
            expect(more.getSender()).toBeNull();
        } finally {
            left.destroy();
            right.destroy();
        }
    });

    it("keeps themes, drag handlers, globals and host content independent across repeated mounts", async () => {
        const globalTheme = theme.ThemeManager.getInstance();
        const initial = globalTheme.listeners.size;
        const left = await app.mount("#left", {...config(20), theme: {templates: {ProgressBar: template("article")}}});
        const right = await app.createYoomountApp().mount(document.querySelector("#right"), config(40));
        const [one] = left.frame.getChildComponents();
        const [two] = right.frame.getChildComponents();
        expect(one.getHtml().get().tagName).toBe("ARTICLE");
        expect(two.getHtml().get().tagName).not.toBe("ARTICLE");
        expect(left.theme).not.toBe(right.theme);
        expect(one.getUI().getDragEngine(one)).not.toBe(two.getUI().getDragEngine(two));
        expect(globalTheme.listeners.size).toBe(initial);
        expect(globalThis.__YM_DEBUG_BUS__).toBeUndefined();
        expect(globalThis.__YM_BOOTSTRAP_DEBUG__).toBeUndefined();
        const other = two.getHtml().get();
        left.theme.setTemplate("ProgressBar", template("aside"));
        expect(one.getHtml().get().tagName).toBe("ASIDE");
        expect(two.getHtml().get()).toBe(other);
        const added = new components.ProgressBar();
        left.frame.addTo("center", added);
        expect(added.getHtml().get().tagName).toBe("ASIDE");
        expect(globalTheme.listeners.size).toBe(initial);
        const done = vi.fn();
        left.onDestroy(done);
        expect(left.destroy()).toBe(true);
        expect(left.destroy()).toBe(false);
        expect(done).toHaveBeenCalledOnce();
        expect(left.theme.listeners.size).toBe(0);
        expect(left.bus.getPluginInstanceRegistry().getInstances()).toEqual([]);
        expect(document.querySelector("#left").innerHTML).toBe("<p>Keep this</p>");
        expect(document.querySelector("#right [role=progressbar]").getAttribute("aria-valuenow")).toBe("40");
        two.setValue(50);
        expect(two.getHtml().get().getAttribute("aria-valuenow")).toBe("50");
        right.destroy();
        const again = await app.mount("#left", config(80));
        expect(document.querySelectorAll("[data-ym-editor]")).toHaveLength(1);
        again.destroy();
        expect(globalTheme.listeners.size).toBe(initial);
    });

    it("disconnects owned resources and never wakes a Worker with a stale sender", async () => {
        const worker = {addEventListener: vi.fn(), removeEventListener: vi.fn(), terminate: vi.fn(), postMessage: vi.fn()};
        const factory = vi.fn(function () { return worker; });
        vi.stubGlobal("Worker", factory);
        const debug = {};
        const instance = await app.mount("#left", {
            ...config(15), queueTransport: {type: "worker", url: "/worker.js"},
            styles: {css: [{rel: "stylesheet", href: "/meter.css"}]}
        }, {debugTarget: debug});
        expect(document.querySelector('link[href="/meter.css"]')).toBeTruthy();
        expect(debug.__YM_BOOTSTRAP_DEBUG__.runtime.getBus()).toBe(instance.bus);
        expect(debug.__YM_DEBUG_BUS__).toBe(instance.bus);
        const sender = instance.bus.getSender();
        instance.destroy();
        expect(debug).toEqual({});
        expect(document.querySelector('link[href="/meter.css"]')).toBeNull();
        expect(worker.terminate).toHaveBeenCalledOnce();
        expect(worker.removeEventListener).toHaveBeenCalledWith(...worker.addEventListener.mock.calls[0]);
        sender.sendMessage({head: "job", body: {name: "AFTER_DESTROY"}});
        expect(factory).toHaveBeenCalledOnce();
    });

    it("rolls back failed startup and never modifies the host before a valid mount", async () => {
        await expect(app.mount("#missing")).rejects.toThrow(/mount/);
        await expect(app.mount("#left", {layout: {children: [{component: "Missing", role: "center"}]}}))
            .rejects.toThrow(/Missing/);
        expect(document.querySelector("#left").innerHTML).toBe("<p>Keep this</p>");
        expect(document.documentElement.hasAttribute("data-ym-page")).toBe(false);
    });

    it("ignores a late classic script and transfers a shared pending load to the remaining editor", async () => {
        const target = {pluginId: "WordCounter", instanceId: "draft"};
        const source = {
            plugins: {
                catalog: [{manifest, self: {src: "/counter.js", type: "text/javascript"}}],
                assembly: [{target, activation: {eager: true}}]
            }
        };
        const left = await app.mount("#left", source);
        const right = await app.mount("#right", source);
        await vi.waitFor(() => {
            expect(document.querySelectorAll('script[src="/counter.js"]')).toHaveLength(1);
            for (const editor of [left, right]) {
                expect(editor.bus.pluginLoader.strategySelector.strategies.get("classic-script").used.size).toBe(1);
            }
        });
        const script = document.querySelector('script[src="/counter.js"]');
        left.destroy();
        expect(script.isConnected).toBe(true);
        const createPlugin = vi.fn();
        vi.stubGlobal("WordCounter", {createPlugin});
        right.destroy();
        expect(script.isConnected).toBe(false);
        script.dispatchEvent(new Event("load"));
        await Promise.resolve();
        expect(createPlugin).not.toHaveBeenCalled();
        expect(script.onload).toBeNull();
        expect(left.bus.getPluginInstanceRegistry().getInstances()).toHaveLength(0);
        expect(right.bus.getPluginDefinitionRegistry().getDefinitions()).toHaveLength(0);
    });

    it("releases the queue and the host even when third-party cleanup throws", async () => {
        const editor = await app.mount("#left", config(30));
        const dispose = vi.spyOn(editor.bus.getQueueTransport(), "dispose");
        const broken = () => { throw new Error("broken extension"); };
        vi.spyOn(editor.bus, "unregisterPlugin").mockImplementationOnce(broken);
        editor.onDestroy(broken);
        expect(() => editor.destroy()).toThrow(AggregateError);
        expect(dispose).toHaveBeenCalledOnce();
        expect(editor.bus.getPluginInstanceRegistry().getInstances()).toEqual([]);
        expect(document.querySelector("[data-ym-editor]")).toBeNull();
    });

    it("can tear down a page and lets a second editor own the same explicit debug target", async () => {
        const target = {};
        const page = await app.startYoomountApp(config(1), {debugTarget: target});
        expect(document.documentElement.hasAttribute("data-ym-page")).toBe(true);
        const next = await app.mount("#right", config(2), {debugTarget: target});
        page.destroy();
        expect(document.documentElement.hasAttribute("data-ym-page")).toBe(false);
        expect(target.__YM_DEBUG_BUS__).toBe(next.bus);
        expect(next.frame.getHtml().get().isConnected).toBe(true);
        next.destroy();
        expect(target).toEqual({});
    });
});
