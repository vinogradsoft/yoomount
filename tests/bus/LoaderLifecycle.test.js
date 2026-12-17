// @vitest-environment jsdom

import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import Bus from "../../src/bus/Bus.js";
import Session from "../../src/bus/Session.js";
import {createRuntimeJobMessage} from "../../src/bus/RuntimeMessageNames.js";

let buses = [];

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    for (let bus of buses) {
        bus.getQueueTransport().dispose();
    }
    buses = [];
    vi.clearAllTimers();
    vi.useRealTimers();
});

function setup({fail = false} = {}) {
    let bus = new Bus();
    buses.push(bus);
    let messages = [];
    bus.getQueueTransport().addEventListener("message", (event) => messages.push(event.data));
    let load = (event, success, failure) => {
        setTimeout(() => (fail ? failure : success)(null, event, null), 1);
    };
    bus.getPluginLoader().strategySelector = {
        select() {
            return {
                name: "test",
                strategy: {
                    load,
                    reload: load,
                    clear() {},
                    resolve() {
                        return {createPlugin: () => ({getName: () => "TestPanel"})};
                    }
                }
            };
        }
    };
    let send = (name, meta, options) => bus.getSender().sendMessage(createRuntimeJobMessage(name, meta, options));
    return {bus, messages, send};
}

describe("loader session lifecycle", () => {
    it("ends an empty session exactly once and keeps session identity separate from trace identity", async () => {
        let {bus, messages, send} = setup();
        send("SESSION_INIT", {id: "empty", countActivity: 0});
        send("SESSION_FINAL", "empty");
        send("SESSION_FINAL", "empty");
        await vi.runAllTimersAsync();

        expect(bus.getPluginLoader().sessionManager.sessions.size).toBe(0);
        let init = messages.find((message) => message.name === "SESSION_INIT");
        let start = messages.find((message) => message.name === "SESSION_START");
        let ends = messages.filter((message) => message.name === "SESSION_END");
        expect(ends).toHaveLength(1);
        expect(ends[0].meta).toMatchObject({sessionId: "empty", history: []});
        expect(start.meta).toMatchObject({id: "empty", countActivity: 0,
            correlationId: init.meta.correlationId, causationId: init.meta.messageId});
        expect(start.meta.messageId).not.toBe(init.meta.messageId);
    });

    it("ends after final even when all tasks completed before final arrived", async () => {
        let {bus, messages, send} = setup();
        send("SESSION_INIT", {id: "early", countActivity: 1});
        send("REGISTER_PLUGIN", {target: {pluginId: "TestPanel"}}, {sessionId: "early"});
        await vi.runAllTimersAsync();
        expect(messages.some((message) => message.name === "SESSION_END")).toBe(false);
        send("SESSION_FINAL", "early");
        await vi.runAllTimersAsync();
        expect(bus.getPluginLoader().sessionManager.sessions.size).toBe(0);
        expect(messages.filter((message) => message.name === "SESSION_END")).toHaveLength(1);
        expect(messages.find((message) => message.name === "SESSION_END").meta).toMatchObject({
            sessionId: "early", history: [{target: {pluginId: "TestPanel"}}]
        });
    });

    it("does not re-emit completion or accept new tasks after a session has ended", () => {
        let sender = {sendMessage: vi.fn()};
        let session = new Session("empty", sender);
        expect(session.final()).toBe(false);
        expect(session.final()).toBe(false);
        expect(session.addTask({meta: {target: {pluginId: "Late"}}})).toBe(false);
        expect(session.activity({name: "REGISTER_COMPLETE", meta: {target: {pluginId: "Late"}}})).toBe(false);
        expect(sender.sendMessage.mock.calls.map(([message]) => message.body.name)).toEqual(["SESSION_START", "SESSION_END"]);
    });

    it.each([
        ["REGISTER_PLUGIN", "REGISTER_START", "REGISTER_COMPLETE", false, false],
        ["UPDATE_PLUGIN", "UPDATE_START", "UPDATE_COMPLETE", false, true],
        ["REGISTER_PLUGIN", "REGISTER_START", "LOAD_ERROR", true, true]
    ])("gives %s lifecycle events fresh ids and retains causality across asynchronous loading", async (requestName, startName, endName, fail, withSource) => {
        let {bus, messages, send} = setup({fail});
        if (requestName === "UPDATE_PLUGIN") {
            bus.registerPlugin({getName: () => "TestPanel"});
        }
        send("SESSION_INIT", {id: "load", countActivity: 1});
        let meta = {
            target: {pluginId: "TestPanel"},
            messageId: "request-id",
            correlationId: "interaction-id",
            causationId: "original-click"
        };
        if (withSource) {
            meta.source = {pluginId: "Bootstrap", instanceId: "bootstrap"};
        }
        send(requestName, meta, {sessionId: "load"});
        send("SESSION_FINAL", "load");
        await vi.runAllTimersAsync();

        let lifecycle = messages.filter((message) => [startName, endName].includes(message.name));
        expect(lifecycle.map((message) => message.name)).toEqual([startName, endName]);
        for (let message of lifecycle) {
            expect(message.meta).toMatchObject({
                target: {pluginId: "TestPanel"},
                correlationId: "interaction-id", causationId: "request-id",
                source: {pluginId: "PluginLoader", instanceId: expect.any(String)}
            });
        }
        let ids = messages.map((message) => message.meta?.messageId).filter(Boolean);
        expect(new Set(ids).size).toBe(ids.length);
        expect(bus.getPluginLoader().sessionManager.sessions.size).toBe(0);
        expect(messages.filter((message) => message.name === "SESSION_END")).toHaveLength(1);
        expect(meta.messageId).toBe("request-id");
        expect(meta.causationId).toBe("original-click");
    });
});
