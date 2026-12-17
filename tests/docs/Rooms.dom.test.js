// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import * as Yoomount from "../../src/Yoomount.js";
import * as participants from "../../examples/rooms/participants.js";
import guide from "../../docs/guides/rooms.md?raw";

const snippets = [...guide.matchAll(/```js\n([\s\S]+?)\n```/g)].map(match => match[1]);
beforeEach(() => vi.stubGlobal("Yoomount", Yoomount));
afterEach(() => vi.unstubAllGlobals());

describe("rooms guide", () => {
    it("switches from the system observer to a manually subscribed hidden plugin in the console", () => {
        const output = {log: vi.fn()};
        const setup = snippets[2].replace('await import("./participants.js")', "participants");
        const {bus, command, replaceObserver} = new Function("participants", "console", [
            setup, snippets[3], "return {bus, command, replaceObserver() {",
            snippets[4], snippets[5], "return {latest, stop() {", snippets[6], "}}; }};"
        ].join("\n"))(participants, output);
        const queue = bus.getQueueTransport();
        try {
            expect(output.log.mock.calls[0][0]).toMatchObject({routeFound: true, owner: {instanceId: "port"}});
            queue.flush();
            bus.getSender().sendMessage(command);
            queue.flush();
            const {latest, stop} = replaceObserver();
            expect(output.log.mock.calls.slice(1)).toEqual([
                ["port", "weather.north.port", 8], ["port", "weather.north.port", 10], [1], [0]
            ]);
            expect(latest.size).toBe(0);
            for (const value of [8, 10]) {
                bus.getSender().sendMessage(command);
                queue.flush();
                expect([...latest]).toEqual([["weather.north.port", value]]);
            }
            stop();
            expect(bus.getMessageDiagnostics(command.body).routeSummary.routeFound).toBe(false);
            expect(bus.getMessageDiagnostics({
                name: "TEMPERATURE_RECORDED", family: "fact", room: "weather.north.port"
            }).routeSummary.subscriberCount).toBe(0);
            expect(bus.getDispatchErrorLog()).toEqual([]);
        } finally {
            queue.dispose();
        }
    });

    it("delivers the station's fact to the right observers and matches whole room segments", () => {
        const {filters, station} = new Function(
            [snippets[0], snippets[1], "return {filters, station};"].join("\n"))();
        const bus = new Yoomount.bus.Bus();
        const queue = bus.getQueueTransport();
        const log = {local: vi.fn(), north: vi.fn(), network: vi.fn()};
        try {
            bus.registerPlugin(station);
            for (const [id, filter] of Object.entries(filters)) {
                bus.registerPlugin(participants.createObserver(id, filter, log[id]));
            }
            const count = room => bus.getMessageDiagnostics({
                name: "TEMPERATURE_RECORDED", family: "fact", room
            }).routeSummary.subscriberCount;
            expect(count("weather.north.port")).toBe(3);
            expect(count("weather.north.port.dock")).toBe(2);
            expect(count("weather.north")).toBe(2);
            expect(count("weather.northeast")).toBe(1);
            expect(count()).toBe(1);

            bus.getSender().sendMessage(Yoomount.bus.createJobMessage("TAKE_READING", {
                family: "command", room: "weather.north.peak",
                meta: {target: {pluginId: "Station", instanceId: "peak"}}
            }));
            queue.flush();
            expect(log.local).not.toHaveBeenCalled();
            for (const handler of [log.north, log.network]) {
                expect(handler).toHaveBeenCalledOnce();
                expect(handler.mock.calls[0][0]).toMatchObject({
                    name: "TEMPERATURE_RECORDED", family: "fact", room: "weather.north.peak",
                    meta: {source: {instanceId: "peak"}, degrees: -3}
                });
            }
        } finally {
            queue.dispose();
        }
    });

    it("requires an exact command room and disambiguates stations by instance", () => {
        const bus = new Yoomount.bus.Bus();
        const room = "weather.north";
        const route = (room, target) => bus.getMessageDiagnostics({
            name: "TAKE_READING", family: "command", room, meta: {target}
        }).routeSummary;
        try {
            bus.registerPlugin(participants.createStation({id: "first", room}, [8]));
            expect(route(room).owner.instanceId).toBe("first");
            expect(route("weather.north.peak").routeFound).toBe(false);
            expect(route(room, {instanceId: "second"}).routeFound).toBe(false);
            bus.registerPlugin(participants.createStation({id: "second", room}, [9]));
            expect(route(room).routeFound).toBe(false);
            expect(route(room, {pluginId: "Station"}).ownerRouting.error).toContain("instanceId");
            expect(route(room, {pluginId: "Station", instanceId: "second"}).owner.instanceId).toBe("second");
        } finally {
            bus.getQueueTransport().dispose();
        }
    });
});
