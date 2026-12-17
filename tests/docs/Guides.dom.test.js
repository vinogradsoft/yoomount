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
