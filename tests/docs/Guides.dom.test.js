// @vitest-environment jsdom
import {readFileSync} from "node:fs";
import {afterEach, describe, expect, it, vi} from "vitest";
import * as Yoomount from "../../src/Yoomount.js";

function read(file) {
    return readFileSync(new URL("../../" + file, import.meta.url), "utf8");
}

// Execute the same snippets that readers copy, each in its own function scope.
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
function run(source) {
    return new AsyncFunction("Yoomount", source)(Yoomount);
}

const notebook = read("examples/basic-editor/main.js").split("await Yoomount.app.startYoomountApp")[0];

// Unsubscribe the example tree before restoring a theme without its custom roles.
async function checkThemedPage(source, check) {
    const manager = Yoomount.theme.ThemeManager.getInstance();
    const previous = manager.getTheme();
    function uninstall(component) {
        for (const child of component.getChildComponents()) uninstall(child);
        component.getUI().uninstallUI(component);
    }
    let page;
    try {
        page = await run(source);
        check(page);
    } finally {
        if (page?.frame) {
            page.frame.setVisible(false);
            uninstall(page.frame);
        }
        document.body.style.removeProperty("--accent");
        manager.setTheme(previous);
    }
}

afterEach(() => {
    document.body.replaceChildren();
    localStorage.clear();
});

it("starts without requesting a sample project or worker", async () => {
    const result = await Yoomount.app.startDefaultYoomountApp();
    expect(result.config.getQueueTransportConfig()).toEqual({type: "local"});
    expect(result.frame.getChildComponents()).toHaveLength(0);
    expect(document.querySelector('[data-ym-role="frame-root"]')).toBeTruthy();
});

describe.each([
    ["ru", "docs/", "Источники"],
    ["en", "docs/en/", "Sources"]
])("%s guides", (_language, directory, title) => {
    const guide = page => read(directory + page + ".md");
    function code(page, index = 0) {
        const matches = [...guide(page).matchAll(/```js\n([\s\S]+?)\n```/g)];
        return matches[index][1];
    }

    it("renders the documented static configuration", async () => {
        const json = guide("reference/config").match(/```json\n([\s\S]+?)\n```/)[1];
        const {frame} = await Yoomount.app.startYoomountApp(JSON.parse(json));
        expect(frame.getChildComponents()[0].getValue()).toBe(65);
    });

    it("opens and reorders the extra document from the tabs guide", async () => {
        const tabs = await run([notebook, code("components/tabs"), "return notebook;"].join("\n"));
        expect(tabs.getActiveContextId()).toBe("links");
        expect(tabs.getContextDescriptors()[0]).toMatchObject({contextId: "links", label: title});
    });

    it("delivers the message from the routing guide to the intended notebook", async () => {
        const tabs = await run([
            notebook, "const {frame, bus} = await Yoomount.app.startYoomountApp({layout: {children: [tabs]}});",
            code("guides/messages", 1), "return frame.getChildComponents()[0];"
        ].join("\n"));
        await vi.waitFor(() => expect(tabs.getActiveContextId()).toBe("notes"));
    });

    it("traces the command and resulting fact without counting dispatch as another command", async () => {
        const readTrace = await run([
            notebook, "const {bus} = await Yoomount.app.startYoomountApp({layout: {children: [tabs]}});",
            code("guides/messages", 2), code("guides/messages", 1),
            "return () => {", code("guides/messages", 3), code("guides/messages", 4),
            "return {trace, chain}; };"
        ].join("\n"));
        await vi.waitFor(() => expect(document.querySelector('[data-ym-context-id="notes"][data-ym-state-selected]')).toBeTruthy());
        const {trace, chain} = readTrace();
        expect(trace.map(entry => entry.phase)).toEqual(["send", "dispatch", "send", "dispatch"]);
        expect(chain.messages.map(entry => entry.normalizedName)).toEqual([
            "TABBED_PANE_SELECT_TAB", "TABBED_PANE_ACTIVE_CONTEXT_CHANGED"
        ]);
        expect(chain.messages[1].causationId).toBe(chain.messages[0].messageId);
    });

    it("replays a tour or a prefix and checks the extra permission for moving tabs", async () => {
        const {bus, notebook, records, repeat, rearrange} = await run([
            code("guides/replay"), code("guides/replay", 1), code("guides/replay", 2),
            "bus.setReplayConfig({...bus.getReplayConfig(), delayMs: 0});",
            code("guides/replay", 3),
            "return {bus, notebook, records, repeat, rearrange() {", code("guides/replay", 4),
            "return {preview, play: async () => {", code("guides/replay", 5), "}}; }};"
        ].join("\n"));
        const tour = ["notes", "sources", "draft"];
        const order = () => notebook.getContextDescriptors().map(tab => tab.contextId);
        expect(records.map(entry => entry.raw.body.meta.contextId)).toEqual(tour);
        expect(bus.getRecorderConfig()).toBeNull();
        const result = await repeat(records.slice(0, 2));
        expect(result).toMatchObject({ok: true, replayedCount: 2});
        await vi.waitFor(() => expect(notebook.getActiveContextId()).toBe("sources"));
        expect(bus.getRecordReplayLog("tour")).toHaveLength(3);
        const {preview, play} = rearrange();
        expect(preview).toMatchObject({
            ok: true, replayableCount: 2, skipped: [{index: 1, reason: "not-allowlisted"}]
        });
        expect(records.map(entry => entry.raw.body.meta.contextId)).toEqual(tour);
        await vi.waitFor(() => expect(order()).toEqual(["sources", "draft", "notes"]));
        await play();
        await vi.waitFor(() => {
            expect(order()).toEqual(["sources", "draft", "notes"]);
            expect(notebook.getActiveContextId()).toBe("notes");
        });
        expect(bus.getDispatchErrorLog()).toEqual([]);
    });

    it("can reopen the saved notebook", async () => {
        const saved = await run([
            notebook, code("guides/state"), "frame.getChildComponents()[0].selectContext('notes');",
            "saveLayout(); return JSON.parse(localStorage.getItem(key));"
        ].join("\n"));
        document.body.replaceChildren();
        const {frame} = await Yoomount.app.startYoomountApp(saved);
        expect(frame.getChildComponents()[0].getActiveContextId()).toBe("notes");
    });

    it("runs the slide guide and keeps the preview separate from the saved order", async () => {
        const strip = await run([
            ...[0, 1, 2, 3].map(index => code("guides/custom-dnd", index)), "return strip;"
        ].join("\n"));
        const [cover, moon] = strip.getItems();
        const zone = strip.getDropZoneProgram("items");
        const drag = moon.getDraggableProgram();
        const order = () => strip.toConfig().state.items.map(item => item.id);
        const position = index => [moon, strip, 1, "items", strip, index, "items"];
        const output = {table: vi.fn(), log: vi.fn()};
        new Function("Yoomount", "strip", "console", code("reference/dnd"))(Yoomount, strip, output);
        expect(output.table.mock.calls[0][0]).toMatchObject([{componentName: "Slide", programName: "slide-card"}]);
        expect(output.table.mock.calls[1][0]).toMatchObject([{
            programName: "items", accepts: ["Slide"], direction: "horizontal"
        }]);
        expect(output.log.mock.calls.map(([, issues]) => issues)).toEqual([[], []]);
        expect(zone.getAcceptable()).toContain(moon.getName());
        expect(drag.dragCondition(cover.getHtml().get(), cover)).toBe(false);
        expect(drag.dragCondition(moon.getHtml().get(), moon)).toBe(true);
        expect(zone.dropCondition(...position(0))).toBe(false);
        expect(zone.drop(...position(0))).toBe(false);
        expect(zone.dropCondition(...position(2))).toBe(true);
        const ghost = drag.createGhost(moon);
        expect(ghost.draggable).not.toBe(moon.getHtml().get());
        expect(ghost.draggable.id).toBe("");
        const track = strip.getHtml().get().querySelector('[data-dnd-dropzone="items"]');
        ghost.dropzoneElement = track;
        zone.insertGhost(...position(2), ghost, 3);
        expect(track.dataset.preview).toBe("2");
        expect(track.children[3]).toBe(ghost.draggable);
        expect(order()).toEqual(["cover", "moon", "mars", "saturn"]);
        zone.removeGhostFeedback(...position(2), ghost);
        expect(track.hasAttribute("data-preview")).toBe(false);
        ghost.draggable.remove();
        expect(zone.drop(...position(2))).toBe(true);
        expect(order()).toEqual(["cover", "mars", "moon", "saturn"]);
    });

    it("updates the label and fill of the meter in the theme guide", async () => {
        const source = [code("guides/themes"), code("guides/themes", 1), "return {frame, progress};"].join("\n");
        await checkThemedPage(source, ({progress}) => {
            progress.setValue(75);
            expect(progress.getRoleTarget("label").textContent).toBe("75%");
            expect(progress.getRoleTarget("value").style.inlineSize).toContain("--studio-progress-bar-ratio");
            expect(progress.getHtml().get().getAttribute("aria-valuenow")).toBe("75");
        });
    });

    it("renders the JSON selector map from the template reference", async () => {
        const json = guide("reference/templates").match(/```json\n([\s\S]+?)\n```/)[1];
        await checkThemedPage("return Yoomount.app.startYoomountApp(" + json + ");", ({frame}) => {
            const [toolbar] = frame.getChildrenInRole("top");
            expect(toolbar.getRoleTarget("controls").querySelector("input").value).toBe("42");
        });
    });

    it("places children by their parent's roles and moves the reading progress with its template", async () => {
        const snippet = index => code("guides/theme-layout", index);
        const source = [
            snippet(0), snippet(1), snippet(2),
            "return {frame, progress, tools, read, hue, move() {", snippet(3),
            "}, inspect(console) {", snippet(5), "}};"
        ].join("\n");
        await checkThemedPage(source, ({frame, progress, tools, read, hue, move, inspect}) => {
            const log = vi.fn();
            inspect({log});
            expect(log.mock.calls).toEqual([[true], [2]]);
            expect(tools.getChildrenInRole("controls")).toEqual([read, hue]);
            const element = progress.getHtml().get();
            expect(element.parentElement.dataset.ymRole).toBe("book-progress");
            read.setValue(68);
            hue.setValue(219);
            move();
            expect(element.parentElement.dataset.ymRole).toBe("tools-progress");
            expect(frame.getChildrenInRole("center")[0]).toBe(progress);
            expect(progress.getValue()).toBe(68);
            expect(document.body.style.getPropertyValue("--accent")).toContain("219");
            frame.setRoleTemplate(null);
            expect(element.parentElement.dataset.ymRole).toBe("book-progress");
            expect(frame.toConfig().layout.roleOverrides).toBeUndefined();
            expect(() => tools.setRoleTemplate(Yoomount.theme.STUDIO_THEME_TEMPLATE_DESCRIPTORS.TopBar))
                .toThrow('missing target selector for child role "controls"');
            expect(tools.getRoleTarget("controls").children).toHaveLength(2);
        });
    });

    it("applies the guide's role override before startup and preserves it on export", async () => {
        const source = [...[0, 1, 4, 2].map(index => code("guides/theme-layout", index)), "return {frame};"].join("\n");
        await checkThemedPage(source, ({frame}) => {
            const [progress] = frame.getChildrenInRole("center");
            expect(progress.getHtml().get().parentElement.dataset.ymRole).toBe("tools-progress");
            expect(frame.toConfig().layout.roleOverrides).toEqual({center: '[data-ym-role="tools-progress"]'});
        });
    });

    it("keeps live API references in the browser guide", () => {
        for (const [, section, name] of guide("reference/api").matchAll(/Yoomount\.(\w+)\.(\w+)/g)) {
            expect(Yoomount[section][name], section + "." + name).toBeDefined();
        }
    });
});
