// @vitest-environment jsdom
import {readFileSync} from "node:fs";
import {afterEach, describe, expect, it, vi} from "vitest";
import * as Yoomount from "../../src/Yoomount.js";

function read(file) {
    return readFileSync(new URL("../../" + file, import.meta.url), "utf8");
}

function code(page, index = 0) {
    const matches = [...read("docs/" + page + ".md").matchAll(/```js\n([\s\S]+?)\n```/g)];
    return matches[index][1];
}

// Execute the same snippets that readers copy, each in its own function scope.
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
function run(source) {
    return new AsyncFunction("Yoomount", source)(Yoomount);
}

const notebook = read("examples/basic-editor/main.js").split("await Yoomount.app.startYoomountApp")[0];

afterEach(() => {
    document.body.replaceChildren();
    localStorage.clear();
});

describe("guides", () => {
    it("starts without requesting a sample project or worker", async () => {
        const result = await Yoomount.app.startDefaultYoomountApp();
        expect(result.config.getQueueTransportConfig()).toEqual({type: "local"});
        expect(result.frame.getChildComponents()).toHaveLength(0);
        expect(document.querySelector('[data-ym-role="frame-root"]')).toBeTruthy();
    });

    it("renders the documented static configuration", async () => {
        const json = read("docs/reference/config.md").match(/```json\n([\s\S]+?)\n```/)[1];
        const {frame} = await Yoomount.app.startYoomountApp(JSON.parse(json));
        expect(frame.getChildComponents()[0].getValue()).toBe(65);
    });

    it("opens and reorders the extra document from the tabs guide", async () => {
        const tabs = await run([notebook, code("components/tabs"), "return notebook;"].join("\n"));
        expect(tabs.getActiveContextId()).toBe("links");
        expect(tabs.getContextDescriptors()[0]).toMatchObject({contextId: "links", label: "Источники"});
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

    it("keeps live API references in the browser guide", () => {
        for (const [, section, name] of read("docs/reference/api.md").matchAll(/Yoomount\.(\w+)\.(\w+)/g)) {
            expect(Yoomount[section][name], section + "." + name).toBeDefined();
        }
    });
});
