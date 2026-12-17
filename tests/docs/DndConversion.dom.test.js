// @vitest-environment jsdom
import {afterAll, beforeEach, describe, expect, it, vi} from "vitest";
import * as Yoomount from "../../src/Yoomount.js";

vi.stubGlobal("Yoomount", Yoomount);
const {Catalog, FilmCard, Schedule, Screening} = await import("../../examples/dnd-conversion/components.js");
afterAll(() => vi.unstubAllGlobals());

describe("film catalogue and screening schedule", () => {
    let catalog, schedule, film, other, drop;
    const times = () => [...document.querySelectorAll(".shows time")].map(el => el.textContent);

    beforeEach(() => {
        const frame = new Yoomount.components.Frame();
        frame.setRoleTemplate(Yoomount.theme.createDataRoleTemplate({
            html: '<main><div data-ym-role="catalog"></div><div data-ym-role="schedule"></div></main>',
            roles: ["catalog", "schedule"]
        }));
        frame.setVisible(true);
        schedule = new Schedule();
        catalog = new Catalog(item => schedule.schedule(item));
        frame.addTo("catalog", catalog);
        frame.addTo("schedule", schedule);
        film = new FilmCard({title: "Берег", minutes: 24, year: 2025, director: "Лена", poster: "coast"});
        other = new FilmCard({title: "Мост", minutes: 16, year: 2024, director: "Вера", poster: "rain"});
        catalog.addTo("films", film);
        catalog.addTo("films", other);
        catalog.transform(catalog);
        drop = schedule.getDropZoneProgram("shows");
        return () => {
            frame.setVisible(false);
            for (const item of [...catalog.items(), ...schedule.items(), catalog, schedule, frame]) {
                item.getUI().uninstallUI(item);
            }
            vi.restoreAllMocks();
        };
    });

    it("reorders the original card without replacing its model or DOM element", () => {
        const model = film.getModel();
        const node = film.getHtml().get();
        const sort = catalog.getDropZoneProgram("films");
        expect(sort.getAcceptable()).toEqual(["FilmCard"]);
        expect(sort.dropCondition(film, catalog, 0, "films", catalog, 0, "films")).toBe(false);
        const args = [film, catalog, 0, "films", catalog, 1, "films"];
        expect(sort.dropCondition(...args)).toBe(true);
        film.unmountFromDom();
        expect(sort.drop(...args)).toBe(true);
        expect(catalog.items()[1]).toBe(film);
        expect(film.getModel()).toBe(model);
        expect(catalog.getRoleTarget("films").lastElementChild).toBe(node);
        expect(schedule.items()).toHaveLength(0);
    });

    it("previews a new start time and restores the schedule without inserting any component", () => {
        schedule.schedule(other);
        const original = schedule.items()[0];
        const insert = vi.spyOn(schedule, "insertChild");
        const args = [film, catalog, 0, "films", schedule, 0, "shows"];
        const ghost = film.getDraggableProgram().createGhost(film);
        expect(drop.dropCondition(...args)).toBe(true);
        drop.insertGhost(...args, ghost, 0);
        expect(ghost.draggable.dataset.start).toBe("18:00");
        expect(times()).toEqual(["18:24"]);
        expect(schedule.items()).toHaveLength(1);
        expect(schedule.items()[0]).toBe(original);
        expect(catalog.items()[0]).toBe(film);
        drop.removeGhostFeedback(...args, ghost);
        ghost.draggable.remove();
        expect(times()).toEqual(["18:00"]);
        expect(insert).not.toHaveBeenCalled();
    });

    it("places a distinct component with only the selected fields between existing shows", () => {
        schedule.keepFilm = true;
        schedule.schedule(other);
        schedule.schedule(other);
        schedule.keepFilm = false;
        const [first, last] = schedule.items();
        const args = [film, catalog, 0, "films", schedule, 1, "shows"];
        expect(drop.getAcceptable()).toEqual(["FilmCard", "Screening"]);
        expect(drop.dropCondition(...args)).toBe(true);
        film.unmountFromDom();
        expect(drop.drop(...args)).toBe(true);
        const show = schedule.items()[1];
        expect(show).toBeInstanceOf(Screening);
        expect(show.getParent()).toBe(schedule);
        expect(show.getRole()).toBe("shows");
        expect(show.getId()).not.toBe(film.getId());
        expect(show.getModel()).not.toBe(film.getModel());
        expect(show.getModel()).toEqual({title: "Берег", minutes: 24, discussion: false});
        expect(film.getParent()).toBeNull();
        expect(catalog.items()).toHaveLength(1);
        expect([...schedule.getRoleTarget("shows").children].map(el => el.id))
            .toEqual([first.getId(), show.getId(), last.getId()]);
        expect(times()).toEqual(["18:00", "18:16", "18:40"]);
        expect(catalog.getDropZoneProgram("films").dropCondition(show, schedule, 1, "shows", catalog, 0, "films"))
            .toBe(false);
    });

    it("remounts the film for a second showing and keeps each discussion with its own screening", () => {
        schedule.keepFilm = true;
        const node = film.getHtml().get();
        film.unmountFromDom();
        expect(drop.drop(film, catalog, 0, "films", schedule, 0, "shows")).toBe(true);
        expect(catalog.getRoleTarget("films").firstElementChild).toBe(node);
        node.querySelector(".add").click();
        const [a, b] = schedule.items();
        expect(a.getModel()).not.toBe(b.getModel());
        a.getHtml().get().querySelector(".discuss").click();
        expect(times()).toEqual(["18:00", "18:34"]);
        expect(b.getModel().discussion).toBe(false);
        expect(film.getModel()).not.toHaveProperty("discussion");
        const args = [a, schedule, 0, "shows", schedule, 1, "shows"];
        expect(drop.dropCondition(...args)).toBe(true);
        a.unmountFromDom();
        expect(drop.drop(...args)).toBe(true);
        expect(schedule.items()[1]).toBe(a);
        expect(times()).toEqual(["18:00", "18:24"]);
        expect(document.querySelector(".show:last-child .discuss").getAttribute("aria-pressed")).toBe("true");
    });

    it("retains the original when the slot is invalid or either parent refuses the change", () => {
        expect(drop.dropCondition(film, catalog, 0, "films", schedule, 1, "shows")).toBe(false);
        expect(drop.dropCondition(film, catalog, 0, "films", schedule, 0, "films")).toBe(false);
        expect(schedule.schedule(film, -1)).toBe(false);
        vi.spyOn(schedule, "insertChild").mockReturnValueOnce(false);
        expect(schedule.schedule(film)).toBe(false);
        vi.spyOn(catalog, "removeComponent").mockReturnValueOnce(false);
        expect(schedule.schedule(film)).toBe(false);
        expect(catalog.items()[0]).toBe(film);
        expect(film.isDomMounted()).toBe(true);
        expect(schedule.items()).toHaveLength(0);
        expect(schedule.getRoleTarget("shows").childElementCount).toBe(0);
    });
});
