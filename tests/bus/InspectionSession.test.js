import {describe, expect, it, vi} from "vitest";
import {InspectionSession} from "../../devtools/session.mjs";

function setup(options) {
    let emit;
    const preflight = vi.fn(() => ({ok: true, replayableCount: 1, skipped: []}));
    const replay = vi.fn(async () => ({ok: true, replayedCount: 1}));
    const editor = {bus: {
        getReplayConfig: () => ({allow: ["OPEN", "MOVE"]}),
        observeMessages(callback) { emit = callback; return () => { emit = null; }; }
    }};
    const api = {
        app: {createBootstrapDebugApi: () => ({app: {createRuntimeDebugApi: vi.fn(), createPluginRuntimeDebugApi: vi.fn()}})},
        bus: {classifyBusEnvelope: event => event.body, classifyBusMessage: message => message,
            resolveBusMessageCausality: vi.fn(), createBusReplayPreflight: preflight, replayBusRecords: replay}
    };
    const session = new InspectionSession(api, editor, options);
    session.start(vi.fn());
    const send = (name, extra = {}) => emit?.({
        phase: "send", ts: 42, payload: {head: "job", body: {name, family: "command", ...extra}}
    });
    return {session, send, preflight, replay};
}

describe("inspection session", () => {
    it("intersects exact command names with the existing policy and excludes transient and replay traffic", () => {
        const {session, send} = setup({allowReplay: ["OPEN", "DELETE"]});
        send("MOVE");
        send("OPEN", {family: "fact"});
        send("DELETE");
        send("OPEN", {transient: true});
        session.playing = true;
        send("OPEN");
        session.playing = false;
        send("OPEN");
        expect(session.commands().map(row => row.id)).toEqual([6]);
    });

    it("drops stale selections and fails closed if preflight skipped a step", async () => {
        const {session, send, preflight, replay} = setup({allowReplay: ["OPEN"], limit: 1});
        send("OPEN");
        session.selected.add(1);
        send("OPEN");
        expect(session.selected.size).toBe(0);
        session.selected.add(2);
        preflight.mockReturnValueOnce({ok: true, skipped: [{}], replayableCount: 1});
        await session.replay();
        expect(replay).not.toHaveBeenCalled();
        expect(session.playing).toBe(false);
        await session.replay();
        expect(replay).toHaveBeenCalledOnce();
        session.close();
        send("OPEN");
        expect(session.records).toEqual([]);
    });

    it("rejects unbounded buffers and invalid allowlists", () => {
        expect(() => setup({limit: Infinity})).toThrow(RangeError);
        expect(() => setup({allowReplay: "OPEN"})).toThrow(TypeError);
    });
});
