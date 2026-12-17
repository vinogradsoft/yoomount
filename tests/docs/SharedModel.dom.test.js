// @vitest-environment jsdom
import {afterAll, describe, expect, it, vi} from "vitest";
import guide from "../../docs/guides/shared-model.md?raw";
import translation from "../../docs/en/guides/shared-model.md?raw";
import * as Yoomount from "../../src/Yoomount.js";

vi.stubGlobal("Yoomount", Yoomount);
const {Week} = await import("../../examples/shared-model/model.js");
const {Chart, RangeUI, LineUI} = await import("../../examples/shared-model/charts.js");
const blocks = source => [...source.matchAll(/```js\n([\s\S]+?)\n```/g)].map(match => match[1]);
const ru = blocks(guide);
const en = blocks(translation);

afterAll(() => vi.unstubAllGlobals());

describe("one model, multiple presentations", () => {
    it("notifies every distinct subscriber once, only for an actual change", () => {
        const day = {low: 11, high: 29, morning: 16, evening: 24};
        const week = new Week([day]);
        const a = {stateChanged: vi.fn()};
        const b = {stateChanged: vi.fn()};
        week.addStateChangedListener(a);
        week.addStateChangedListener(b);
        week.addStateChangedListener(a);
        expect(week.getStateChangedListenerCount()).toBe(2);
        for (const value of [24, 10, 30, 18.5, NaN]) expect(week.setEvening(value)).toBe(false);
        expect(week.select(0)).toBe(false);
        expect(week.select(1)).toBe(false);
        expect(a.stateChanged).not.toHaveBeenCalled();
        expect(week.setEvening(29)).toBe(true);
        expect(a.stateChanged).toHaveBeenCalledTimes(1);
        expect(b.stateChanged).toHaveBeenCalledTimes(1);
        expect(a.stateChanged.mock.calls[0][0].getSource()).toBe(week);
        expect(week.getDay()).toEqual({...day, evening: 29});
        expect(Object.isFrozen(week.getDay())).toBe(true);
        week.removeStateChangedListener(b);
        week.setEvening(11);
        expect(a.stateChanged).toHaveBeenCalledTimes(2);
        expect(b.stateChanged).toHaveBeenCalledTimes(1);
    });

    const chartFrom = snippets => new Function("Yoomount", snippets[3] + "\nreturn Chart;")(Yoomount);
    it.each([
        ["example", Chart, ru, "вечером"],
        ["Russian guide", chartFrom(ru), ru, "вечером"],
        ["English guide", chartFrom(en), en, "evening"]
    ])("shares one reference across all views in the %s", (_, Component, snippets, evening) => {
        const {week, ranges, line} = new Function("Week", "Chart", "RangeUI", "LineUI",
            snippets[0] + "\nreturn {week, ranges, line};")(Week, Component, RangeUI, LineUI);
        expect(ranges).not.toBe(line);
        expect(ranges.getUI()).toBeInstanceOf(RangeUI);
        expect(line.getUI()).toBeInstanceOf(LineUI);
        expect(week.getStateChangedListenerCount()).toBe(0);
        const frame = new Yoomount.components.Frame();
        frame.setRoleTemplate(Yoomount.theme.createDataRoleTemplate({
            html: '<main><div data-ym-role="ranges"></div><div data-ym-role="line"></div></main>',
            roles: ["ranges", "line"]
        }));
        frame.setVisible(true);
        const components = [frame, ranges, line];
        try {
            new Function("frame", "ranges", "line", snippets[1])(frame, ranges, line);
            expect(ranges.getModel()).toBe(week);
            expect(line.getModel()).toBe(week);
            expect(week.getStateChangedListenerCount()).toBe(2);
            const a = vi.spyOn(ranges, "stateChanged");
            const b = vi.spyOn(line, "stateChanged");
            const summary = new Function("Yoomount", "frame", "week", "Chart", "showSubscriptions",
                snippets[4] + "\nreturn summary;")(Yoomount, frame, week, Component, vi.fn());
            components.push(summary);
            expect(week.getStateChangedListenerCount()).toBe(3);
            expect(summary.getModel()).toBe(week);
            const output = summary.getRoleTarget("reading");
            expect(output.textContent).toContain(evening + " 24 °C");
            line.getHtml().get().querySelector('[data-step="1"]').click();
            expect(output.textContent).toContain(evening + " 25 °C");
            expect(a).toHaveBeenCalledTimes(1);
            expect(b).toHaveBeenCalledTimes(1);
            frame.removeComponent(summary);
            for (let value = 26; value <= 29; value++) {
                frame.removeComponent(line);
                expect(week.getStateChangedListenerCount()).toBe(1);
                const calls = b.mock.calls.length;
                week.setEvening(value);
                expect(b).toHaveBeenCalledTimes(calls);
                frame.addTo("line", line);
                expect(week.getStateChangedListenerCount()).toBe(2);
                expect(line.getRoleTarget("value").textContent).toBe(value + " °C");
            }
            expect(line.getHtml().get().querySelector('[data-step="1"]').disabled).toBe(true);
            line.getHtml().get().querySelector('[data-step="-1"]').click();
            expect(week.getDay().evening).toBe(28);
            expect(ranges.getRoleTarget("value").textContent).toBe("28 °C");
            frame.setVisible(false);
            expect(week.getStateChangedListenerCount()).toBe(0);
        } finally {
            frame.setVisible(false);
            for (const component of components) component.getUI().uninstallUI(component);
        }
    });
});
