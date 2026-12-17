import {test, expect} from "./fixture.mjs";

test("repeated mounts release plugin DOM, workers, tabs, theme subscriptions and DevTools", async ({
    page,
    browserName
}) => {
    test.setTimeout(60000);
    let scripts = 0;
    page.on("request", request => {
        if (request.url().endsWith("/counter.js")) scripts++;
    });
    await page.goto("/examples/");
    await page.addStyleTag({url: "/dist/yoomount.css"});
    await page.addScriptTag({url: "/dist/yoomount.js"});
    const rounds = 12;
    await page.evaluate(async () => {
        const {app, components, theme} = window.Yoomount;
        const {attachDevTools} = await import("/dist/devtools/index.mjs");
        const {default: manifest} = await import("/examples/custom-plugin/counter.manifest.js");
        const host = document.body.appendChild(document.createElement("section"));
        const inspector = document.body.appendChild(document.createElement("aside"));
        host.style.height = "360px";
        const refs = new Map();
        const observe = (name, object) => {
            if (!refs.has(name)) refs.set(name, []);
            refs.get(name).push(new WeakRef(object));
        };
        const liveWorkers = new Set();
        let started = 0;
        window.Worker = class extends Worker {
            constructor(...args) {
                super(...args);
                liveWorkers.add(this);
                started++;
            }
            terminate() {
                liveWorkers.delete(this);
                super.terminate();
            }
        };
        const target = {pluginId: "WordCounter", instanceId: "draft"};
        const config = {
            queueTransport: {type: "worker", url: "/dist/queue-worker.js"},
            plugins: {
                catalog: [{manifest, self: {src: "/examples/custom-plugin/counter.js", type: "text/javascript"}}],
                assembly: [{target, activation: {eager: false}}]
            },
            layout: {
                children: [
                    {
                        component: "TabbedPane",
                        role: "center",
                        runtime: {
                            pluginId: "Documents",
                            instanceId: "docs",
                            transport: {
                                accept: ["TABBED_PANE_SELECT_TAB", "TABBED_PANE_MOVE_TAB", "TABBED_PANE_CLOSE_TAB"]
                            }
                        }
                    },
                    {
                        component: "ExternalPluginHost",
                        role: "right",
                        runtime: {pluginId: "NotesHost", instanceId: "notes"},
                        state: {target, runtimeProfile: "dom-bound", visible: true}
                    }
                ]
            }
        };
        const globalTheme = theme.ThemeManager.getInstance();
        const initial = globalTheme.listeners.size;
        const waitForNote = () =>
            new Promise((resolve, reject) => {
                const ready = () => host.querySelector(".notes textarea");
                if (ready()) return resolve(ready());
                const observer = new MutationObserver(() => {
                    if (!ready()) return;
                    observer.disconnect();
                    clearTimeout(timer);
                    resolve(ready());
                });
                const timer = setTimeout(() => {
                    observer.disconnect();
                    reject(new Error("WordCounter did not mount"));
                }, 5000);
                observer.observe(host, {subtree: true, childList: true});
            });
        window.cycle = async (destroy, inspectFirst = false) => {
            const editor = await app.mount(host, config);
            const early = inspectFirst && (await attachDevTools(editor, inspector));
            const note = await waitForNote();
            const panel = early || (await attachDevTools(editor, inspector));
            panel.show("Components");
            const output = host.querySelector(".notes output");
            note.value = "two simple words";
            note.dispatchEvent(new Event("input"));
            if (!output.textContent.endsWith("3")) throw new Error("Plugin was not active");
            const [pane] = editor.frame.getChildComponents();
            observe("editor", editor);
            observe("bus", editor.bus);
            observe("root", host.firstElementChild);
            observe("panel", panel);
            observe("note", note);
            observe("plugin", editor.bus.getPluginInstanceResolver().resolve(target));
            const listeners = editor.theme.listeners.size;
            for (let i = 0; i < 8; i++) {
                const contextId = "tab-" + i;
                const content = new components.Slider();
                pane.openContext({contextId, title: contextId, content});
                observe("tab", pane.getTabContainer().getTabById(contextId));
                observe("content", content);
                pane.closeContext(contextId);
            }
            if (editor.theme.listeners.size !== listeners) throw new Error("Closed tabs retained theme listeners");
            window.disposeCurrent = () => {
                if (!editor.destroy() || editor.destroy()) throw new Error("Expected one successful teardown");
                note.value = "after";
                note.dispatchEvent(new Event("input"));
                if (!output.textContent.endsWith("3")) throw new Error("Plugin still listens after unmount");
                if (
                    host.childElementCount ||
                    inspector.childElementCount ||
                    editor.theme.listeners.size ||
                    editor.bus.getPluginInstanceRegistry().getInstances().length ||
                    globalTheme.listeners.size !== initial ||
                    liveWorkers.size
                )
                    throw new Error("Owned resources remain after destroy");
                window.disposeCurrent = null;
            };
            if (destroy) window.disposeCurrent();
            return started;
        };
        window.survivors = () =>
            Object.fromEntries([...refs].map(([name, items]) => [name, items.filter(ref => ref.deref()).length]));
    });
    const session = browserName === "chromium" ? await page.context().newCDPSession(page) : null;
    async function collect() {
        await session.send("HeapProfiler.collectGarbage");
        return page.evaluate(() => window.survivors());
    }
    await page.evaluate(() => window.cycle(false));
    if (session) {
        await expect.poll(collect).toMatchObject({editor: 1, plugin: 1, tab: 0, content: 0});
    }
    await page.evaluate(() => window.disposeCurrent());
    const workers = await page.evaluate(async count => {
        let total;
        for (let i = 1; i < count; i++) total = await window.cycle(true, i % 2 === 1);
        return total;
    }, rounds);
    expect(workers).toBe(rounds);
    expect(scripts).toBe(1);
    if (session)
        await expect
            .poll(collect)
            .toEqual({editor: 0, bus: 0, root: 0, panel: 0, note: 0, plugin: 0, tab: 0, content: 0});
});
