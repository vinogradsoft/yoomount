import {test, expect} from "./fixture.mjs";

test("two independent editors can save, destroy, restore and reset their tabs", async ({page}) => {
    await page.goto("/examples/embedded/");
    const first = page.locator("#sea");
    const close = first.locator(".controls button");
    const route = first.locator('[data-ym-context-id="route"]');
    const other = page.locator("#mountains [data-ym-editor]");
    await expect(other).toHaveCount(1);
    await other.evaluate(node => (node.dataset.persist = "yes"));
    await route.locator('[data-ym-role="tab-title"]').click();
    await expect(route).toHaveAttribute("data-ym-state-selected", "true");
    await close.click();
    await expect(first.locator("[data-ym-editor]")).toHaveCount(0);
    await close.click();
    await expect(route).toHaveAttribute("data-ym-state-selected", "true");
    await page.locator("input").uncheck();
    await close.click();
    await close.click();
    await expect(first.locator('[data-ym-context-id="journal"]')).toHaveAttribute("data-ym-state-selected", "true");
    await expect(other).toHaveAttribute("data-persist", "yes");
    expect(await page.evaluate(() => Boolean(window.__YM_DEBUG_BUS__ || window.__YM_BOOTSTRAP_DEBUG__))).toBe(false);
});

test("embedded notebooks reorder tabs independently before and after a remount", async ({page}) => {
    await page.goto("/examples/embedded/");
    const sea = page.locator("#sea");
    const mountains = page.locator("#mountains");
    const toggle = book => book.locator(".controls button").click();
    const titles = book => book.locator('[data-ym-role="tab-title"]');
    const tab = (book, id) => book.locator(`[data-ym-context-id="${id}"]`);
    const moveBefore = (book, source, target) =>
        tab(book, source)
            .locator('[data-ym-role="tab-title"]')
            .dragTo(tab(book, target), {targetPosition: {x: 8, y: 13}});

    await toggle(sea);
    await expect(titles(sea)).toHaveCount(0);
    await moveBefore(mountains, "route", "journal");
    await expect(titles(mountains)).toHaveText(["Маршрут", "Дневник"]);

    await toggle(sea);
    await expect(titles(sea)).toHaveText(["Дневник", "Маршрут"]);
    await toggle(mountains);
    await expect(titles(mountains)).toHaveCount(0);
    await toggle(mountains);
    await expect(titles(mountains)).toHaveText(["Маршрут", "Дневник"]);
    await moveBefore(mountains, "journal", "route");
    await expect(titles(mountains)).toHaveText(["Дневник", "Маршрут"]);
    await moveBefore(sea, "route", "journal");
    await expect(titles(sea)).toHaveText(["Маршрут", "Дневник"]);
    await expect(titles(mountains)).toHaveText(["Дневник", "Маршрут"]);
});

test("an omitted move command warns at startup and a rejected drop leaves both tabs usable", async ({page}) => {
    const warnings = [];
    page.on("console", message => {
        if (message.type() === "warning" && message.text().startsWith("[Yoomount]")) warnings.push(message.text());
    });
    await page.goto("/examples/embedded/");
    await page.locator("#sea [data-ym-editor]").waitFor();
    const report = await page.evaluate(async () => {
        const {notebook} = await import("/examples/embedded/pages.js");
        const config = notebook("sea");
        delete config.layout.children[0].runtime.transport.accept.TABBED_PANE_MOVE_TAB;
        const host = document.createElement("section");
        host.id = "missing-move";
        host.style.height = "290px";
        document.body.prepend(host);
        const runtime = await window.Yoomount.app.mount(host, config);
        return runtime.config.getLayoutDiagnostics();
    });
    expect(report.summary).toMatchObject({errors: 0, warnings: 1});
    expect(warnings).toEqual([
        expect.stringContaining("layout.children[0].runtime.transport.accept.TABBED_PANE_MOVE_TAB")
    ]);
    const tabs = page.locator("#missing-move [data-ym-context-id]");
    const titles = tabs.locator('[data-ym-role="tab-title"]');
    await titles.last().dragTo(tabs.first(), {targetPosition: {x: 8, y: 13}});
    await expect(titles).toHaveText(["Дневник", "Маршрут"]);
    await titles.last().click();
    await expect(tabs.last()).toHaveAttribute("data-ym-state-selected", "true");
    await titles.first().click();
    await expect(tabs.first()).toHaveAttribute("data-ym-state-selected", "true");
});

test("native ESM mounts in a host without altering its content or the page", async ({page}) => {
    await page.goto("/examples/");
    const result = await page.evaluate(async () => {
        const {app} = await import("/dist/yoomount.mjs");
        const style = document.createElement("link");
        style.rel = "stylesheet";
        style.href = "/dist/yoomount.css";
        const loaded = new Promise(resolve => (style.onload = resolve));
        const host = document.createElement("section");
        host.style.height = "240px";
        host.innerHTML = "<p>Keep</p>";
        document.body.append(host);
        const before = getComputedStyle(document.body).fontFamily;
        document.head.append(style);
        await loaded;
        const editor = await app.mount(host, {
            layout: {children: [{component: "ProgressBar", role: "center", state: {value: 42}}]},
            queueTransport: {type: "worker", url: "/dist/queue-worker.js"}
        });
        const value = host.querySelector("[role=progressbar]").getAttribute("aria-valuenow");
        editor.destroy();
        return {
            value,
            content: host.innerHTML,
            font: getComputedStyle(document.body).fontFamily === before,
            global: Boolean(window.Yoomount),
            second: editor.destroy()
        };
    });
    expect(result).toEqual({value: "42", content: "<p>Keep</p>", font: true, global: false, second: false});
});

test("classic plugin code runs once across simultaneous and subsequent mounts", async ({page}) => {
    let scripts = 0;
    page.on("request", request => {
        if (request.url().endsWith("/counter.js")) scripts++;
    });
    await page.goto("/examples/embedded/");
    await page.evaluate(async () => {
        const target = {pluginId: "WordCounter", instanceId: "draft"};
        const config = {
            plugins: {
                catalog: [
                    {
                        manifestRef: location.origin + "/examples/custom-plugin/counter.manifest.js",
                        self: {src: "/examples/custom-plugin/counter.js", type: "text/javascript"}
                    }
                ],
                assembly: [{target, activation: {eager: false}}]
            },
            layout: {
                children: [
                    {
                        component: "ExternalPluginHost",
                        role: "center",
                        runtime: {pluginId: "NotesHost", instanceId: "notes"},
                        state: {target, runtimeProfile: "dom-bound", visible: true}
                    }
                ]
            }
        };
        window.newCounter = id => {
            const host = document.createElement("div");
            host.id = id;
            document.body.append(host);
            return window.Yoomount.app.mount(host, config);
        };
        window.counters = await Promise.all([window.newCounter("first"), window.newCounter("second")]);
    });
    await expect(page.locator(".notes textarea")).toHaveCount(2);
    await page.locator("#second textarea").fill("four words in here");
    await page.evaluate(async () => {
        window.counters[0].destroy();
        window.counters.push(await window.newCounter("third"));
    });
    await expect(page.locator("#third textarea")).toHaveCount(1);
    await expect(page.locator("#second output")).toHaveText(/4$/);
    await page.evaluate(() => window.counters.forEach(counter => counter.destroy()));
    await expect(page.locator(".notes")).toHaveCount(0);
    expect(scripts).toBe(1);
});
