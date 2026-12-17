import {test, expect} from "./fixture.mjs";

test("Worker feeds a surrogate and hands off the buffered commands once", async ({page}) => {
    await page.goto("/examples/lazy-plugin/");
    await page.locator("#series").click();
    await expect(page.locator("#buffer")).toHaveText("4");
    await expect(page.locator('script[src$="/route.js"]')).toHaveCount(0);
    await page.locator("#skip").click();
    await expect(page.locator("#done")).toHaveText("4");
    await expect(page.locator("#length")).toHaveText("4,96 км");
    await expect(page.locator("#buffer")).toHaveText("0");
    await page.locator('[data-point="forest"]').click();
    await expect(page.locator("#done")).toHaveText("5");
    await expect(page.locator('script[src$="/route.js"]')).toHaveCount(1);
});

test("room subscriptions route commands, facts and events", async ({page}) => {
    await page.goto("/examples/rooms/");
    for (const station of ["port", "peak", "bay"]) await page.locator(`[data-station="${station}"]`).click();
    await page.locator('[value="signal"]').check();
    await page.locator('[data-station="peak"]').click();
    await expect(page.locator(".observers output")).toHaveText(["1", "3", "4"]);
    await expect(page.locator("#north strong")).toHaveText("Перевал · сигнал");
});

test("two views share one model and remove their subscriptions", async ({page}) => {
    await page.goto("/examples/shared-model/");
    await page.locator('[data-ym-role="ranges"] [data-step="1"]').click();
    await expect(page.locator('[data-ym-role="line"] output')).toHaveText("25 °C");
    await page.locator("#toggle").click();
    await expect(page.locator("#count")).toHaveText("1");
    await page.locator('[data-ym-role="ranges"] [data-step="1"]').click();
    await page.locator("#toggle").click();
    await expect(page.locator("#count")).toHaveText("2");
    await expect(page.locator('[data-ym-role="line"] output')).toHaveText("26 °C");
});

for (const queue of ["local", "worker"]) {
    test("record and replay tab changes via " + queue, async ({page}) => {
        await page.goto("/examples/replay/?queue=" + queue);
        const select = id => page.locator(`[data-ym-context-id="${id}"] [data-ym-role="tab-title"]`).click();
        await page.locator("#record").click();
        await select("draft");
        await expect(page.locator("#steps li")).toHaveCount(0);
        for (const id of ["notes", "notes", "sources", "draft", "draft"]) await select(id);
        await expect(page.locator("#fact")).toContainText("Черновик");
        await page.locator("#record").click();
        await expect(page.locator("#steps li")).toHaveCount(3);
        await select("sources");
        await page.locator("#play").click();
        await expect(page.locator("#steps li:last-child[aria-current]")).toHaveCount(1);
        await expect(page.locator("#status")).toHaveText("Повторено шагов — 3");
        await expect(page.locator("[data-ym-state-selected]")).toHaveAttribute("data-ym-context-id", "draft");
        await expect(page.locator("#steps li")).toHaveCount(3);
        await page.locator("#record").click();
        await page.locator("#record").click();
        await expect(page.locator("#steps li")).toHaveCount(0);
        await expect(page.locator("#play")).toBeDisabled();
    });
}

test("a user can finish the loading pause through its checkbox and keep the six points in order", async ({page}) => {
    await page.goto("/examples/lazy-plugin/");
    const point = id => page.locator(`[data-point="${id}"]`);
    await point("forest").click();
    await expect(point("forest")).toBeDisabled();
    await expect(page.locator("#series")).toBeDisabled();
    await expect(page.locator("#skip")).toBeVisible();
    await point("camp").click();
    await expect(page.locator("#buffer")).toHaveText("2");
    await page.locator("#pause").uncheck();
    await expect(page.locator("#done")).toHaveText("2");
    for (const id of ["lake", "pass", "peak", "spring"]) await point(id).click();
    await expect(page.locator("#done")).toHaveText("6");
    await expect(page.locator("#buffer")).toHaveText("0");
    await expect(page.locator("#itinerary")).toHaveText("Лес → Лагерь → Озеро → Перевал → Пик → Родник");
    await expect(page.locator("#steps tr td:nth-child(2)")).toHaveText(["2", "2", "1", "1", "1", "1"]);
    await expect(page.locator("[data-point]:enabled")).toHaveCount(0);
});

test("the signal uses no sensor sample and a new reading preserves exact and branch isolation", async ({page}) => {
    await page.goto("/examples/rooms/");
    await page.locator('[value="signal"]').check();
    await page.locator('[data-station="bay"]').click();
    await expect(page.locator("#path")).toContainText("SIGNAL_SENT");
    await expect(page.locator("#path")).not.toContainText("TAKE_READING");
    await expect(page.locator(".observers output")).toHaveText(["0", "0", "1"]);
    await page.locator('[value="reading"]').check();
    await page.locator('[data-station="bay"]').click();
    await expect(page.locator("#network strong")).toHaveText("Бухта · 21 °C");
    await expect(page.locator("#path")).toHaveText(/TAKE_READING.*TEMPERATURE_RECORDED/);
    await page.locator('[data-station="port"]').click();
    await expect(page.locator(".observers output")).toHaveText(["1", "1", "3"]);
    await expect(page.locator("#room")).toHaveText("weather.north.port");
});

test("both charts follow the selected day and enforce its limits even after repeated reconnects", async ({page}) => {
    await page.goto("/examples/shared-model/");
    const ranges = page.locator('[data-ym-role="ranges"]');
    const line = page.locator('[data-ym-role="line"]');
    await line.locator('[data-index="0"]').click();
    await expect(ranges.locator("output")).toHaveText("14 °C");
    for (let i = 0; i < 4; i++) await ranges.locator('[data-step="1"]').click();
    await expect(line.locator("output")).toHaveText("18 °C");
    await expect(line.locator('[data-step="1"]')).toBeDisabled();
    for (let i = 0; i < 3; i++) {
        await page.locator("#toggle").click();
        await expect(page.locator("#count")).toHaveText("1");
        await ranges.locator('[data-step="-1"]').click();
        await page.locator("#toggle").click();
        await expect(page.locator("#count")).toHaveText("2");
    }
    await expect(line.locator("output")).toHaveText("15 °C");
    await line.locator('[data-step="-1"]').click();
    await expect(ranges.locator("output")).toHaveText("14 °C");
});

test("twelve actual changes stop recording and the next tour starts empty", async ({page}) => {
    await page.goto("/examples/replay/?queue=worker");
    await page.locator("#record").click();
    for (let i = 0; i < 12; i++) {
        const id = i % 2 ? "draft" : "notes";
        await page.locator(`[data-ym-context-id="${id}"] [data-ym-role="tab-title"]`).click();
    }
    await expect(page.locator("#record")).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("#steps li")).toHaveCount(12);
    await page.locator("#record").click();
    await expect(page.locator("#steps li")).toHaveCount(0);
    await expect(page.locator("#play")).toBeDisabled();
});
