import {test, expect} from "./fixture.mjs";
import {base, examples} from "../../site/catalog.mjs";
import {englishExamples} from "../../site/english.mjs";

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
    await page.setViewportSize({width: 768, height: 900});
    await page.goto(base);
    await expect(page.locator(".VPNavBarExtra > button")).toBeInViewport({ratio: 1});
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
    const requests = [];
    page.on("request", request => {
        if (request.url().includes("/live/examples/custom-plugin/")) requests.push(request.url());
    });
    await page.goto(base + "guides/plugins.html");
    await page.locator('.vp-doc a[href$="#file-counter.manifest.js"]').first().click();
    const template = page.locator(".ym-source");
    await expect(template).toContainText("WordCounter");
    await expect(template).toContainText("supportedProfiles");
    await page.reload();
    await expect(template).toContainText("supportedProfiles");
    await expect(page.locator('.ym-files [aria-pressed="true"]')).toHaveText("counter.manifest.js");
    expect(requests).toEqual([]);
    await page.getByRole("tab", {name: "Демо"}).click();
    await expect(page.frameLocator("#demo-pane-0 iframe").locator(".notes textarea")).toBeVisible();
});

test("a growing Worker recording fits the page and survives a keyboard tab switch", async ({page}) => {
    await page.setViewportSize({width: 375, height: 845});
    await page.goto(base + "examples/replay.html");
    const demo = page.frameLocator("#demo-pane-0 iframe");
    await demo.getByRole("link", {name: "Worker"}).click();
    await expect(demo.locator("nav [aria-current]")).toHaveText("Worker");
    await demo.locator("#record").click();
    const steps = demo.locator("#steps li");
    for (let index = 0; index < 10; index++) {
        const id = ["notes", "sources", "draft"][index % 3];
        await demo.locator(`[data-ym-context-id="${id}"] [data-ym-role="tab-title"]`).click();
        await expect(steps).toHaveCount(index + 1);
    }
    await demo.locator("#record").click();
    const fits = () => expect.poll(() => demo.locator("html").evaluate(el => el.scrollHeight - el.clientHeight));
    await fits().toBeLessThan(3);
    await page.setViewportSize({width: 1300, height: 880});
    await page.getByRole("tab", {name: "Код", exact: true}).press("Enter");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("tab", {name: "Демо"})).toHaveAttribute("aria-selected", "true");
    await expect(steps).toHaveCount(10);
    await expect(demo.locator("nav [aria-current]")).toHaveText("Worker");
    await fits().toBeLessThan(3);
});

test("English search and language switching keep the relevant section in view", async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto(base + "en/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
    await expect(page.locator(".ym-primary")).toHaveAttribute("href", base + "en/getting-started.html");
    await page.locator(".VPNavBarSearch button").first().click();
    const search = page.locator(".VPLocalSearchBox");
    await search.locator("input").fill("surrogate");
    const section = "#why-the-worker-sees-some-commands-twice";
    await search
        .locator('a[href$="/en/guides/lazy-plugin.html' + section + '"]')
        .first()
        .click();
    await expect(page.locator("h2" + section)).toBeInViewport();
    await expect(page.locator(".ym-demo-link a")).toHaveAttribute("href", base + "en/examples/lazy-plugin.html");
    const languages = page.locator(".VPNavBarTranslations");
    await languages.hover();
    await languages.getByText("Русский", {exact: true}).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "ru-RU");
    await expect(page.locator("h2").filter({has: page.locator(section)})).toBeInViewport();
    await expect(page.locator(".ym-demo-link button")).toContainText("Попробовать здесь");
});

test("changing language keeps the selected file without starting the hidden demo", async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto(base + "en/guides/shared-model.html");
    await page.locator('.vp-doc a[href$="#file-model.js"]').first().click();
    await expect(page.locator(".ym-workspace h1")).toHaveText("One model, two charts");
    await expect(page.locator(".ym-source")).toContainText("class Week");
    await page.locator(".ym-files").getByText("charts.js", {exact: true}).click();
    const menu = page.locator(".VPNavBarTranslations");
    await menu.hover();
    await menu.getByText("Русский", {exact: true}).click();
    await expect(page.locator(".ym-workspace h1")).toHaveText("Одна модель, два графика");
    await expect(page).toHaveURL(/\/yoomount\/examples\/shared-model\.html#file-charts\.js$/);
    await expect(page.locator(".ym-source")).toContainText("class Chart");
    await expect(page.locator(".ym-workspace iframe")).toHaveCount(0);
    await page.getByRole("tab", {name: "Демо"}).click();
    await expect(page.frameLocator(".ym-workspace iframe").locator('[data-ym-role="line"] output')).toHaveText("24 °C");
});

test("mobile navigation switches the gallery and filters in English", async ({page}) => {
    await page.setViewportSize({width: 375, height: 840});
    await page.goto(base + "examples/");
    await page.locator(".VPNavBarHamburger").click();
    const menu = page.locator(".VPNavScreenTranslations");
    await menu.locator("button").click();
    await menu.getByText("English", {exact: true}).click();
    await expect(page.locator(".ym-gallery h1")).toHaveText("Try Yoomount");
    await expect(page.locator(".ym-card")).toHaveCount(englishExamples.length);
    await page.getByRole("button", {name: "Messages", exact: true}).click();
    await page.getByPlaceholder("Title or component").fill("surrogate");
    await expect(page.locator(".ym-card")).toHaveCount(1);
    await expect(page.locator(".ym-card")).toHaveAttribute("href", base + "en/examples/lazy-plugin.html");
    await page.getByPlaceholder("Title or component").fill("nosuchcomponent");
    await page.getByRole("button", {name: "Reset filters"}).click();
    await expect(page.locator(".ym-card")).toHaveCount(englishExamples.length);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const {prefix, items, code, walkthrough} of [
    {prefix: "", items: examples, code: "Код", walkthrough: "Как это работает"},
    {prefix: "en/", items: englishExamples, code: "Code", walkthrough: "How it works"}
]) {
    for (const item of items) {
        test("runnable example and source for " + prefix + item.id, async ({page}) => {
            await page.setViewportSize({width: 375, height: 875});
            await page.goto(base + prefix + "examples/" + item.id + ".html");
            await expect(page.locator(".ym-workspace h1")).toHaveText(item.title);
            await expect(page.locator(".ym-workspace-links a").first()).toHaveAttribute(
                "href",
                base + prefix + item.guide + ".html"
            );
            const demo = page.frameLocator("#demo-pane-0 iframe");
            await expect(demo.locator('[data-ym-role="frame-root"]').first()).toBeAttached();
            await expect(demo.locator('a[href$="/live/examples/"]')).toHaveCount(0);
            await expect(demo.locator("body > main > h1")).toHaveCount(0);
            await expect
                .poll(() => demo.locator("html").evaluate(el => el.scrollHeight - el.clientHeight))
                .toBeLessThan(3);
            await page.getByRole("tab", {name: code, exact: true}).click();
            await expect(page.locator(".ym-source pre")).not.toBeEmpty();
            await page.getByRole("tab", {name: walkthrough}).click();
            await expect(page.locator(".ym-explanation h2").first()).toHaveText(
                prefix ? "Try it yourself" : "Попробуйте сами"
            );
            await expect(page.locator('.ym-explanation a[href$="#file-main.js"]').first()).toBeVisible();
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        });
    }
}
