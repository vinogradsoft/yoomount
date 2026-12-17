import {test, expect} from "./fixture.mjs";
import {base, examples} from "../../site/catalog.mjs";

test("the home editor remains usable on narrow screens and after a resize", async ({page}) => {
    await page.setViewportSize({width: 390, height: 860});
    await page.goto(base);
    const editor = page.frameLocator(".ym-showcase iframe");
    const poster = editor.locator("iframe:visible");
    const color = () => poster.evaluate(frame => frame.contentDocument.querySelector(".planet")?.dataset.tone);
    const input = editor.locator('input[data-ym-attribute-name="data-tone"]');
    await expect(input).toHaveValue("ink");
    // WebKit cannot always attach a second FrameLocator to a sandboxed srcdoc.
    // Click through the actual poster viewport, including its overlaid text and orbit.
    const position = await poster.evaluate(frame => {
        const rect = frame.contentDocument.querySelector(".planet").getBoundingClientRect();
        return {x: rect.x + rect.width * 0.44, y: rect.y + rect.height * 0.32};
    });
    await poster.click({position});
    await expect(input).toHaveValue("coral");
    await input.fill("mint");
    await editor.getByText("Set", {exact: true}).click();
    await expect.poll(color).toBe("mint");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.setViewportSize({width: 1440, height: 900});
    await expect(input).toHaveValue("mint");
    await expect.poll(color).toBe("mint");
    const logo = page.locator(".VPNavBarTitle .logo:visible");
    await expect(logo).toHaveAttribute("src", base + "brand/yoomount.svg");
    await page.locator(".VPNavBarAppearance button").click();
    await expect(logo).toHaveAttribute("src", base + "brand/yoomount-dark.svg");
});

test("local Cyrillic search finds the surrogate guide and the guide runs a Worker on demand", async ({page}) => {
    await page.goto(base);
    await page.locator(".VPNavBarSearch button").first().click();
    const search = page.locator(".VPLocalSearchBox");
    await search.locator("input").fill("суррогат");
    await search.locator('a[href*="/guides/lazy-plugin"]').first().click();
    await expect(page).toHaveURL(/guides\/lazy-plugin\.html/);
    const demo = page.locator(".ym-demo-link");
    await expect(demo.locator("iframe")).toHaveCount(0);
    await demo.getByRole("button").click();
    const frame = demo.frameLocator("iframe");
    await frame.locator("#series").click();
    await expect(frame.locator("#buffer")).toHaveText("4");
    await frame.locator("#skip").click();
    await expect(frame.locator("#done")).toHaveText("4");
});

test("filtering the gallery and switching source files preserves the live model", async ({page}) => {
    await page.goto(base + "examples/");
    await expect(page.locator(".ym-card")).toHaveCount(examples.length);
    await page.getByPlaceholder("Название или компонент").fill("abstractmodel");
    await expect(page.locator(".ym-card")).toHaveCount(1);
    await page.locator(".ym-card").click();
    const frame = page.frameLocator("#demo-pane-0 iframe");
    const value = frame.locator('[data-ym-role="line"] output');
    await frame.locator('[data-ym-role="ranges"] [data-step="1"]').click();
    await expect(value).toHaveText("25 °C");
    await page.getByRole("tab", {name: "Код", exact: true}).click();
    await page.locator(".ym-files").getByText("model.js", {exact: true}).click();
    await expect(page.locator(".ym-source")).toContainText("class Week");
    await expect(page).toHaveURL(/#file-model\.js$/);
    await page.getByRole("tab", {name: "Как это работает"}).click();
    await expect(page.locator(".ym-explanation")).toContainText("В среду");
    await page.getByRole("tab", {name: "Демо"}).click();
    await expect(value).toHaveText("25 °C");
    await page.getByRole("button", {name: "Перезапустить пример"}).click();
    await expect(value).toHaveText("24 °C");
});

test("guide links open the requested source file and survive reload", async ({page}) => {
    await page.goto(base + "guides/plugins.html");
    await page.locator('.vp-doc a[href$="#file-counter.manifest.js"]').first().click();
    const template = page.locator(".ym-source");
    await expect(template).toContainText("WordCounter");
    await expect(template).toContainText("supportedProfiles");
    await page.reload();
    await expect(template).toContainText("supportedProfiles");
    await expect(page.locator('.ym-files [aria-pressed="true"]')).toHaveText("counter.manifest.js");
});

for (const item of examples) {
    test("runnable example and source for " + item.id, async ({page}) => {
        await page.setViewportSize({width: 375, height: 875});
        await page.goto(base + "examples/" + item.id + ".html");
        await expect(page.locator(".ym-workspace h1")).toHaveText(item.title);
        const demo = page.frameLocator("#demo-pane-0 iframe");
        await expect(demo.locator('[data-ym-role="frame-root"]').first()).toBeAttached();
        await page.getByRole("tab", {name: "Код", exact: true}).click();
        await expect(page.locator(".ym-source pre")).not.toBeEmpty();
        await page.getByRole("tab", {name: "Как это работает"}).click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
}
