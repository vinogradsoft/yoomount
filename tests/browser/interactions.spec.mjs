import {test, expect} from "./fixture.mjs";

const title = (page, id) => page.locator(`[data-ym-context-id="${id}"] [data-ym-role="tab-title"]`);
const selected = page => page.locator("[data-ym-state-selected=true]");

test("a draft survives switching and sorting, including closing the other tab", async ({page}) => {
    await page.goto("/examples/basic-editor/");
    const document = page.locator("iframe:visible");
    const draft = () =>
        document.evaluate(frame => frame.contentDocument.querySelector("[contenteditable]")?.textContent);
    await expect.poll(draft).toContain("Здесь");
    await document.evaluate(frame => frame.contentDocument.querySelector("[contenteditable]").focus());
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Keep these changes");
    await expect.poll(draft).toBe("Keep these changes");
    await title(page, "notes").click();
    await expect(selected(page)).toHaveAttribute("data-ym-context-id", "notes");
    await title(page, "notes").dragTo(page.locator('[data-ym-context-id="draft"]'), {targetPosition: {x: 6, y: 12}});
    await expect(page.locator('[data-ym-role="tab-title"]')).toHaveText(["Заметки", "Черновик"]);
    await page.locator('[data-ym-context-id="notes"] [data-ym-role="tab-close-trigger"]').click();
    await expect(page.locator("[data-ym-context-id]")).toHaveCount(1);
    await expect.poll(draft).toBe("Keep these changes");
    await page.locator('[data-ym-role="tab-close-trigger"]').click();
    await expect(page.locator("[data-ym-context-id],iframe")).toHaveCount(0);
});

test("the poster keeps the selection and edits across divider drags and tab changes, then restores", async ({page}) => {
    await page.goto("/examples/layout/");
    const tone = page.locator('input[data-ym-attribute-name="data-tone"]');
    const poster = page.locator("iframe:visible");
    const headline = () => poster.evaluate(frame => frame.contentDocument.querySelector("h1")?.dataset.tone);
    await expect(tone).toHaveValue("ink");
    await tone.fill("mint");
    await page.getByRole("button", {name: "Set", exact: true}).click();
    await expect.poll(headline).toBe("mint");
    const divider = page.locator('[data-ym-role="split-pane-divider"]');
    const start = await divider.boundingBox();
    await page.mouse.move(start.x + start.width / 2, start.y + 50);
    await page.mouse.down();
    await page.mouse.move(start.x - 87, start.y + 50, {steps: 8});
    await page.mouse.up();
    await expect.poll(async () => (await divider.boundingBox()).x).toBeLessThan(start.x - 45);
    await title(page, "notes").click();
    await expect(selected(page)).toHaveAttribute("data-ym-context-id", "notes");
    await title(page, "poster").click();
    await expect.poll(headline).toBe("mint");
    await expect(tone).toHaveValue("mint");
    await page.locator("#restore").click();
    await expect(tone).toHaveValue("ink");
    await expect.poll(headline).toBe("ink");
});

test("zoom respects step and bounds, then resets without losing keyboard input", async ({page}) => {
    await page.goto("/examples/custom-component/");
    const zoom = page.getByRole("slider");
    for (const [key, value] of [
        ["End", "200"],
        ["ArrowRight", "200"],
        ["Home", "25"],
        ["ArrowLeft", "25"]
    ]) {
        await zoom.press(key);
        await expect(zoom).toHaveValue(value);
    }
    await page.getByRole("button", {name: "Сбросить"}).click();
    await expect(zoom).toHaveValue("100");
    await zoom.press("ArrowLeft");
    await expect(zoom).toHaveValue("75");
    await expect(page.locator('[data-ym-role="slider-value"]')).toHaveText("75");
});

test("custom progress template completes, starts over and stays accessible", async ({page}) => {
    await page.goto("/examples/custom-theme/");
    const meter = page.getByRole("progressbar");
    await expect(meter).toHaveAttribute("aria-valuenow", "40");
    for (const value of [60, 80, 100, 0, 20]) {
        await page.getByRole("button").click();
        await expect(meter).toHaveAttribute("aria-valuenow", String(value));
        await expect(meter.locator("output")).toHaveText(value + "%");
    }
});

test("switching theme and role targets keeps both controls connected to the book", async ({page}) => {
    await page.goto("/examples/theme-layout/");
    const controls = page.getByRole("slider");
    const progress = page.getByRole("progressbar");
    await controls.first().press("ArrowRight");
    await expect(progress).toHaveAttribute("aria-valuenow", "43");
    await controls.last().press("ArrowLeft");
    await expect(page.locator("body")).toHaveCSS("--hue", "190");
    await page.locator("#light").check();
    await page.locator("#below").check();
    for (const [checked, role] of [
        [true, "tools-progress"],
        [false, "book-progress"]
    ]) {
        await page.locator("#alternate").setChecked(checked);
        await expect(page.locator(`[data-ym-role="${role}"]`).getByRole("progressbar")).toHaveAttribute(
            "aria-valuenow",
            "43"
        );
        await expect(page.locator("#routes code").first()).toHaveText("Frame.center → " + role);
        await expect(controls).toHaveCount(2);
        await expect(controls.last()).toHaveValue("190");
    }
    await controls.first().press("Home");
    await expect(progress).toHaveAttribute("aria-valuenow", "0");
});

test("file selection rejects a mixed batch and oversized file without losing the previous list", async ({page}) => {
    await page.goto("/examples/drag-and-drop/");
    const files = page.locator("input[type=file]");
    const file = (name, bytes = 2) => ({name, mimeType: "text/plain", buffer: Buffer.alloc(bytes)});
    const zone = page.locator('[data-ym-role="file-drop-zone-root"]');
    await files.setInputFiles([file("a.txt"), file("b.md")]);
    await expect(zone).toContainText("2 files selected");
    await files.setInputFiles([file("partial.txt"), file("bad.bin")]);
    await expect(zone).toContainText("File type is not accepted");
    await expect(zone).not.toContainText("partial.txt");
    await files.setInputFiles([file("large.txt", 1024 * 1024 + 1)]);
    await expect(zone).toContainText("File is too large");
    await files.setInputFiles(file("exact.MD", 1024 * 1024));
    await expect(zone).toContainText("3 files selected");
    for (const name of ["a.txt", "b.md", "exact.MD"]) await expect(zone).toContainText(name);
});

test("a DOM plugin counts edited words across whitespace, punctuation and an empty note", async ({page}) => {
    await page.goto("/examples/custom-plugin/");
    const text = page.getByRole("textbox");
    const words = page.locator(".notes output");
    await expect(words).toHaveText(/2$/);
    await text.fill("  Берег,  море\n\nи дом. ");
    await expect(words).toHaveText(/4$/);
    await text.fill(" ");
    await expect(words).toHaveText(/0$/);
    await text.fill("Ещё раз");
    await expect(words).toHaveText(/2$/);
});

test("the cover is protected and a rejected drag can be followed by valid sorting", async ({page}) => {
    await page.goto("/examples/custom-dnd/");
    const slide = id => page.locator(`[data-slide="${id}"]`);
    const order = page.locator("#order");
    const start = "Обложка → Луна → Марс → Сатурн";
    await expect(order).toHaveText(start);
    await expect(slide("cover").locator("button").first()).toBeDisabled();
    await expect(slide("moon").locator('[data-shift="-1"]')).toBeDisabled();
    await slide("moon")
        .locator(".picture")
        .dragTo(slide("cover"), {targetPosition: {x: 5, y: 37}});
    await expect(order).toHaveText(start);
    await expect(page.locator("#history")).toContainText("insertProhibitedFeedback");
    await expect(page.locator(".slide-preview,[data-preview]")).toHaveCount(0);
    await slide("mars")
        .locator(".picture")
        .dragTo(slide("moon"), {targetPosition: {x: 5, y: 37}});
    await expect(order).toHaveText("Обложка → Марс → Луна → Сатурн");
    await expect(page.locator("#history")).toContainText("dragend");
    await slide("moon").locator('[data-shift="-1"]').press("Enter");
    await expect(order).toHaveText(start);
    await expect(page.locator(".slide")).toHaveCount(4);
});

test("copying two screenings keeps the models independent and a rejected reverse drag restores the schedule", async ({
    page
}) => {
    await page.goto("/examples/dnd-conversion/");
    const schedule = page.locator(".shows");
    const screenings = schedule.locator(".show");
    const film = page.locator(".film").first();
    await page.locator("#keep").check();
    await film.locator(".add").click();
    await film.locator(".add").click();
    await expect(page.locator(".film")).toHaveCount(4);
    await expect(screenings).toHaveCount(2);
    await screenings.first().locator(".discuss").click();
    await expect(screenings.locator("time")).toHaveText(["18:00", "18:34"]);
    await expect(screenings.last().locator(".discuss")).toHaveAttribute("aria-pressed", "false");
    await screenings.first().locator('[data-shift="1"]').click();
    await expect(screenings.locator("time")).toHaveText(["18:00", "18:24"]);
    await expect(screenings.last().locator(".discuss")).toHaveAttribute("aria-pressed", "true");
    await screenings.last().locator("strong").dragTo(film);
    await expect(screenings.locator("time")).toHaveText(["18:00", "18:24"]);
    await expect(page.locator(".film")).toHaveCount(4);
    await page.locator("#keep").uncheck();
    await film.locator(".add").click();
    await expect(page.locator(".film")).toHaveCount(3);
    await expect(screenings.locator("time")).toHaveText(["18:00", "18:24", "18:58"]);
});
