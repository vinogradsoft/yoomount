// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import DockArea from "../../src/components/DockArea.js";
import Frame from "../../src/components/Frame.js";
import Instruments from "../../src/components/Instruments.js";
import Palettes from "../../src/components/Palettes.js";
import Slot from "../../src/components/Slot.js";
import ThemeManager from "../../src/components/ui/ThemeManager.js";
import {
    createDndTemplateDiagnostics,
    DND_TEMPLATE_DIAGNOSTIC_CODES
} from "../../src/dnd/DnDTemplateDiagnostics.js";

function withDefaultTheme(callback) {
    let themeManager = ThemeManager.getInstance();
    let previousTheme = themeManager.getTheme();
    try {
        themeManager.setTheme(null);
        return callback();
    } finally {
        themeManager.setTheme(previousTheme);
    }
}

function getRoot(component) {
    return component.getHtml().get();
}

function issueCodes(diagnostics) {
    return diagnostics.issues.map((issue) => issue.code);
}

describe("DnDTemplateDiagnostics", () => {

    it("checks each component's own markers in a composed frame and dock tree", () => withDefaultTheme(() => {
        let frame = new Frame();
        let dock = new DockArea();
        let instruments = new Instruments();
        dock.add(instruments);
        frame.addTo("left", dock);

        expect(getRoot(frame).contains(getRoot(instruments))).toBe(true);
        expect(createDndTemplateDiagnostics(frame).summary).toMatchObject({
            ok: true, draggableMarkerCount: 0, dropzoneMarkerCount: 0
        });
        expect(createDndTemplateDiagnostics(dock).summary).toMatchObject({
            ok: true, draggableMarkerCount: 0, dropzoneMarkerCount: 1
        });
        expect(createDndTemplateDiagnostics(instruments).summary.ok).toBe(true);

        getRoot(instruments).removeAttribute("data-dnd-draggable");
        expect(createDndTemplateDiagnostics(dock).summary.ok).toBe(true);
        expect(issueCodes(createDndTemplateDiagnostics(instruments))).toContain(
            DND_TEMPLATE_DIAGNOSTIC_CODES.DRAGGABLE_PROGRAM_NOT_MARKED
        );
        getRoot(dock).querySelector('[data-dnd-dropzone="items"]').setAttribute("data-dnd-dropzone", "broken");
        expect(issueCodes(createDndTemplateDiagnostics(dock))).toContain(
            DND_TEMPLATE_DIAGNOSTIC_CODES.DROPZONE_PROGRAM_NOT_FOUND
        );
        expect(createDndTemplateDiagnostics(frame).summary.ok).toBe(true);
    }));

    it("accepts aligned draggable and drop-zone template markers", () => withDefaultTheme(() => {
        let slot = new Slot();
        let slotDiagnostics = createDndTemplateDiagnostics(slot);

        expect(slotDiagnostics.summary.ok).toBe(true);
        expect(slotDiagnostics.draggable).toMatchObject({
            markerCount: 1,
            handleCount: 2,
            programName: "slot-root",
            ok: true
        });
        expect(slotDiagnostics.draggable.handles.map((handle) => handle.name)).toEqual(["slot", "slot"]);
        expect(slotDiagnostics.draggable.handles.every((handle) => handle.scopedToDraggable === true)).toBe(true);

        let palettes = new Palettes();
        let palettesDiagnostics = createDndTemplateDiagnostics(palettes);

        expect(palettesDiagnostics.summary.ok).toBe(true);
        expect(palettesDiagnostics.draggable).toMatchObject({
            markerCount: 1,
            handleCount: 1,
            programName: "dock-item",
            ok: true
        });
        expect(palettesDiagnostics.dropzones).toMatchObject([{
            name: "slots",
            role: "default",
            registered: true,
            element: {
                tagName: "div",
                role: "panel-slots",
                dndRole: "default",
                dropzone: "slots"
            }
        }]);

        let frame = new Frame();
        let frameDiagnostics = createDndTemplateDiagnostics(frame);

        expect(frameDiagnostics.summary.ok).toBe(true);
        expect(frameDiagnostics.dropzones).toEqual([]);

        let dockArea = new DockArea();
        let dockAreaDiagnostics = createDndTemplateDiagnostics(dockArea);

        expect(dockAreaDiagnostics.summary.ok).toBe(true);
        expect(dockAreaDiagnostics.dropzones).toMatchObject([{
            name: "items",
            role: "items",
            registered: true,
            element: {
                tagName: "div",
                role: "dock-area-items",
                dndRole: "items",
                dropzone: "items"
            }
        }]);
    }));

    it("diagnoses draggable markers that lost their program", () => withDefaultTheme(() => {
        let slot = new Slot();
        slot.setDraggableProgram(null);

        let diagnostics = createDndTemplateDiagnostics(slot);

        expect(diagnostics.summary.ok).toBe(false);
        expect(issueCodes(diagnostics)).toContain(
            DND_TEMPLATE_DIAGNOSTIC_CODES.DRAGGABLE_PROGRAM_NOT_FOUND
        );
    }));

    it("diagnoses draggable programs that lost their template marker", () => withDefaultTheme(() => {
        let slot = new Slot();
        getRoot(slot).removeAttribute("data-dnd-draggable");

        let diagnostics = createDndTemplateDiagnostics(slot);

        expect(diagnostics.summary.ok).toBe(false);
        expect(issueCodes(diagnostics)).toContain(
            DND_TEMPLATE_DIAGNOSTIC_CODES.DRAGGABLE_PROGRAM_NOT_MARKED
        );
    }));

    it("diagnoses drag handles that are not scoped to a draggable owner", () => withDefaultTheme(() => {
        let slot = new Slot();
        let root = getRoot(slot);
        let handle = root.querySelector("[data-dnd-draghandle]");
        root.removeAttribute("data-dnd-draggable");
        handle.setAttribute("data-dnd-draghandle", "");

        let diagnostics = createDndTemplateDiagnostics(slot);
        let codes = issueCodes(diagnostics);

        expect(diagnostics.summary.ok).toBe(false);
        expect(diagnostics.draggable.handleCount).toBe(2);
        expect(codes).toContain(DND_TEMPLATE_DIAGNOSTIC_CODES.DRAGGABLE_PROGRAM_NOT_MARKED);
        expect(codes).toContain(DND_TEMPLATE_DIAGNOSTIC_CODES.DRAGHANDLE_NAME_EMPTY);
        expect(codes).toContain(DND_TEMPLATE_DIAGNOSTIC_CODES.DRAGHANDLE_WITHOUT_DRAGGABLE_MARKER);
        expect(diagnostics.draggable.handles[0]).toMatchObject({
            name: null,
            scopedToDraggable: false
        });
    }));

    it("diagnoses drop-zone names and roles that drift away from container programs", () => withDefaultTheme(() => {
        let palettes = new Palettes();
        let dropzone = getRoot(palettes).querySelector("[data-dnd-dropzone]");
        dropzone.setAttribute("data-dnd-dropzone", "wrong-slots");
        dropzone.removeAttribute("data-dnd-role");

        let diagnostics = createDndTemplateDiagnostics(palettes);
        let codes = issueCodes(diagnostics);

        expect(diagnostics.summary.ok).toBe(false);
        expect(codes).toContain(DND_TEMPLATE_DIAGNOSTIC_CODES.DROPZONE_ROLE_MISSING);
        expect(codes).toContain(DND_TEMPLATE_DIAGNOSTIC_CODES.DROPZONE_PROGRAM_NOT_FOUND);
        expect(codes).toContain(DND_TEMPLATE_DIAGNOSTIC_CODES.DROPZONE_PROGRAM_NOT_MARKED);
        expect(diagnostics.dropzones[0]).toMatchObject({
            name: "wrong-slots",
            role: null,
            registered: false
        });
    }));

});
