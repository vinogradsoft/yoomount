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
        for (const id of ["notes", "sources", "draft"]) await select(id);
        await expect(page.locator("#fact")).toContainText("Черновик");
        await page.locator("#record").click();
        await expect(page.locator("#steps li")).toHaveCount(3);
        await select("sources");
        await page.locator("#play").click();
        await expect(page.locator("#steps li:last-child[aria-current]")).toHaveCount(1);
        await expect(page.locator("[data-ym-state-selected]")).toHaveAttribute("data-ym-context-id", "draft");
        await expect(page.locator("#steps li")).toHaveCount(3);
    });
}
