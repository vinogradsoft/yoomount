// @vitest-environment jsdom
import {describe, expect, it, vi} from "vitest";
import {app, bus} from "../../src/Yoomount.js";

describe("passive bus diagnostics", () => {
    it("isolates message snapshots from other observers, application commands and the macro log", async () => {
        const editor = await app.mount(document.body, {
            layout: {children: [{
                component: "TabbedPane", role: "center",
                runtime: {pluginId: "Tabs", instanceId: "tabs",
                    transport: {accept: {TABBED_PANE_SELECT_TAB: {family: "command"}}}},
                state: {contexts: [{contextId: "draft"}, {contextId: "notes"}]}
            }]}
        });
        const name = "TABBED_PANE_SELECT_TAB";
        const recorder = {enabled: true, mode: "macro-record", phases: ["send"], allow: [name], logKey: "app"};
        editor.bus.setRecorderConfig(recorder);
        const records = [];
        editor.bus.observeMessages(({payload}) => {
            if (payload.body?.name === name) payload.body.meta.contextId = "draft";
        });
        const unsubscribe = editor.bus.observeMessages(record => records.push(record));
        const command = bus.createJobMessage(name, {
            family: "command", meta: {target: {pluginId: "Tabs", instanceId: "tabs"}, contextId: "notes"}
        });
        editor.bus.getSender().sendMessage(command);
        await vi.waitFor(() => expect(editor.frame.getChildComponents()[0].getActiveContextId()).toBe("notes"));
        expect(records.filter(({payload}) => (payload.body ?? payload).name === name)
            .map(({phase}) => phase)).toEqual(["send", "dispatch"]);
        expect(editor.bus.getRecorderConfig()).toBe(recorder);
        expect(editor.bus.getRecordReplayLog("app").map(record => record.raw.body.meta.contextId)).toEqual(["notes"]);
        expect(unsubscribe()).toBe(true);
        expect(unsubscribe()).toBe(false);
        const count = records.length;
        editor.bus.getSender().sendMessage(command);
        expect(records).toHaveLength(count);
        editor.destroy();
        expect(editor.bus.observeMessages(() => {})()).toBe(false);
    });

    it("keeps delivering when an observer fails", () => {
        const instance = new bus.Bus();
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const observer = vi.fn();
        instance.observeMessages(() => { throw new Error("inspector"); });
        instance.observeMessages(observer);
        instance.getSender().sendMessage(bus.createJobMessage("TEST"));
        expect(observer).toHaveBeenCalledOnce();
        expect(warn).toHaveBeenCalledOnce();
        warn.mockRestore();
        instance.dispose();
    });
});
