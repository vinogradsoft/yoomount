import {test, expect} from "./fixture.mjs";

const tools = page => page.locator("#tools");
const view = (page, name) => tools(page).getByRole("tab", {name, exact: true}).click();
const tab = (page, id) => page.locator(`#editor [data-ym-context-id="${id}"]`);
const detail = page => tools(page).locator(".ymdt-detail");
const list = page => tools(page).locator(".ymdt-list");

test("the inspector follows a signal and exposes only permitted commands to replay", async ({page}) => {
    await page.goto("/examples/devtools/");
    await expect(tools(page).getByRole("tab")).toHaveCount(7);
    await list(page).getByText("Tab · luna").click();
    await expect(tab(page, "luna")).toHaveClass(/ymdt-inspected/);
    await view(page, "Plugins");
    await expect(tab(page, "luna")).not.toHaveClass(/ymdt-inspected/);
    await list(page).getByText("Receiver", {exact: true}).click();
    await expect(detail(page)).toContainText("RECEIVE_SIGNAL");
    await view(page, "Rooms");
    await list(page).getByText("space.radio", {exact: true}).click();
    await expect(detail(page)).toContainText("SIGNAL_RECEIVED");
    await tools(page).locator("[data-clear]").click();
    await tab(page, "mars").getByText("Марс").click();
    await expect(tab(page, "mars")).toHaveAttribute("data-ym-state-selected", "true");
    await page.locator("#receive").click();
    await expect(page.locator(".receive output")).toHaveText("Марс · сигнал 1");
    await view(page, "Timeline");
    await list(page).getByText("RECEIVE_SIGNAL", {exact: true}).click();
    await expect(detail(page).locator(".ymdt-point code")).toHaveText([
        "RECEIVE_SIGNAL",
        "RECEIVE_SIGNAL",
        "SIGNAL_RECEIVED",
        "SIGNAL_RECEIVED"
    ]);
    await view(page, "Messages");
    await tools(page).getByRole("searchbox").fill("space.radio");
    await expect(list(page).locator("button")).toHaveCount(4);
    await tools(page).locator("[data-pause]").click();
    await expect(tools(page).locator("[data-pause]")).toHaveAttribute("aria-pressed", "true");
    await page.locator("#receive").click();
    await expect(page.locator(".receive output")).toHaveText("Марс · сигнал 2");
    await expect(list(page).locator("button")).toHaveCount(4);
    await tools(page).locator("[data-pause]").click();
    await view(page, "Replay");
    await expect(list(page).locator("button")).toHaveCount(1);
    await expect(list(page)).not.toContainText("RECEIVE_SIGNAL");
    await list(page).locator("input").check();
    await tab(page, "vega").getByText("Вега").click();
    await expect(tab(page, "vega")).toHaveAttribute("data-ym-state-selected", "true");
    await tools(page).locator("[data-replay]").click();
    await expect(tab(page, "mars")).toHaveAttribute("data-ym-state-selected", "true");
    await expect(tools(page).locator("footer")).toContainText("отправлено — 1");
    await expect(list(page).locator("button")).toHaveCount(2);
    await page.locator("#toggle").click();
    await expect(tools(page)).toBeEmpty();
    await page.locator("#receive").click();
    await expect(page.locator(".receive output")).toHaveText("Марс · сигнал 3");
    await page.locator("#toggle").click();
    await view(page, "Messages");
    await expect(list(page).locator("button")).toHaveCount(0);
    expect(await page.evaluate(() => Boolean(window.__YM_DEBUG_BUS__ || window.__YM_BOOTSTRAP_DEBUG__))).toBe(false);
});

test("DnD identifies the drop program without intercepting the gesture", async ({page}) => {
    await page.goto("/examples/devtools/");
    await view(page, "DnD");
    await expect(list(page)).toContainText("workspace-split");
    await tab(page, "luna")
        .getByText("Луна")
        .dragTo(tab(page, "vega"), {targetPosition: {x: 61, y: 13}});
    await expect(page.locator('#editor [data-ym-role="tab-title"]')).toHaveText(["Марс", "Вега", "Луна"]);
    await expect(tools(page).locator("footer")).toContainText("drop → luna → tabs");
});

test("ES module panel bounds history, disables replay by default and follows editor teardown", async ({page}) => {
    await page.goto("/examples/");
    const values = await page.evaluate(async () => {
        const {app, bus} = await import("/dist/yoomount.mjs");
        const {attachDevTools} = await import("/dist/devtools/index.mjs");
        const target = document.createElement("aside");
        document.body.append(target);
        const editor = await app.mount(document.body, {});
        const config = {mode: "macro-record", enabled: true, allow: ["TEST"]};
        editor.bus.setRecorderConfig(config);
        const panel = await attachDevTools(editor, target, {limit: 2});
        for (const name of ["ONE", "TWO", "THREE"]) {
            editor.bus.getSender().sendMessage(bus.createJobMessage(name, {family: "command"}));
        }
        panel.show("Messages");
        const names = [...target.querySelectorAll(".ymdt-list b")].map(node => node.textContent);
        panel.show("Replay");
        const disabled = target.querySelector("[data-replay]").disabled;
        const status = target.querySelector("footer").textContent;
        const recorder = editor.bus.getRecorderConfig() === config;
        editor.destroy();
        return {names, disabled, recorder, status, empty: target.children.length === 0, again: panel.destroy()};
    });
    expect(values).toMatchObject({names: ["THREE", "TWO"], recorder: true, disabled: true, empty: true, again: false});
    expect(values.status).toContain("allowReplay");
});

test("a film dragged to another parent becomes a screening with a different model", async ({page}) => {
    await page.goto("/examples/dnd-conversion/");
    const card = page.locator(".film").first();
    const originalId = await card.getAttribute("id");
    await card.dragTo(page.locator(".shows"));
    await expect(page.locator(".show strong")).toHaveText("Тихий берег");
    await expect(page.locator(".show")).not.toHaveAttribute("id", originalId);
    await expect(page.locator(".film")).toHaveCount(3);
    await page.locator("#models").click();
    const model = JSON.parse(await page.locator(".show pre").textContent());
    expect(model).toMatchObject({title: "Тихий берег", minutes: 24});
    expect(model).not.toHaveProperty("director");
});
