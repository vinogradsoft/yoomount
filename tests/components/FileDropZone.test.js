// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import FileDropZone, {FILE_DROP_ZONE_FILES_DROPPED} from "../../src/components/FileDropZone.js";
import FrameEnvironment from "../../src/bootstrap/FrameEnvironment.js";
import {
    FILE_DROP_ZONE_REJECT_MULTIPLE,
    FILE_DROP_ZONE_REJECT_SIZE,
    FILE_DROP_ZONE_REJECT_TYPE,
    FILE_DROP_ZONE_STATE_DROPPED,
    FILE_DROP_ZONE_STATE_OVER,
    FILE_DROP_ZONE_STATE_REJECTED,
    normalizeFileDropAccept
} from "../../src/components/FileDropZoneModel.js";
import FileDropZoneDropProgram from "../../src/dnd2/FileDropZoneDropProgram.js";

function createFile(name, type = "text/plain", content = "x") {
    return new File([content], name, {type});
}

describe("FileDropZone", () => {

    it("normalizes accept config and installs a native files drop program", () => {
        let component = new FileDropZone({
            accept: ".md, text/plain",
            multiple: true,
            maxSizeBytes: 100
        });

        expect(component.getName()).toBe("FileDropZone");
        expect(component.getAccept()).toEqual([".md", "text/plain"]);
        expect(component.isMultiple()).toBe(true);
        expect(component.getMaxSizeBytes()).toBe(100);
        expect(component.getDropZoneProgram("files")).toBeInstanceOf(FileDropZoneDropProgram);
        expect(normalizeFileDropAccept([".MD", " image/* "])).toEqual([".md", "image/*"]);
    });

    it("keeps raw File objects local while exposing descriptors", () => {
        let component = new FileDropZone({
            accept: [".md"],
            multiple: false
        });
        let listener = {
            firePropertyChange: vi.fn()
        };
        let file = createFile("notes.md", "text/markdown", "hello");

        component.addPropertyChangeListener(listener, FILE_DROP_ZONE_FILES_DROPPED);

        expect(component.requestDropFiles([file], "input")).toBe(true);

        expect(component.getDragState()).toBe(FILE_DROP_ZONE_STATE_DROPPED);
        expect(component.getDroppedFiles()).toEqual([file]);
        expect(component.getDroppedFileDescriptors()).toEqual([{
            name: "notes.md",
            size: 5,
            type: "text/markdown",
            lastModified: file.lastModified
        }]);
        expect(listener.firePropertyChange).toHaveBeenCalled();
        expect(listener.firePropertyChange.mock.calls[0][0].getNewValue().source).toBe("input");
    });

    it("builds from layout state", () => {
        let environment = new FrameEnvironment();
        let component = new FileDropZone();

        environment.setDefinition({
            state: {
                accept: [".md", "image/*"],
                multiple: true,
                maxSizeBytes: 100
            }
        });
        component.buildFromEnvironment(environment);

        expect(component.isMultiple()).toBe(true);
        expect(component.getAccept()).toEqual([".md", "image/*"]);
        expect(component.getMaxSizeBytes()).toBe(100);
    });

    it("stores multiple files when the component allows multiple payloads", () => {
        let component = new FileDropZone({
            accept: [".md", ".json"],
            multiple: true
        });
        let markdownFile = createFile("notes.md", "text/markdown", "hello");
        let jsonFile = createFile("config.json", "application/json", "{}");

        expect(component.requestDropFiles([markdownFile, jsonFile], "drag")).toBe(true);

        expect(component.getDroppedFiles()).toEqual([markdownFile, jsonFile]);
        expect(component.getDroppedFileDescriptors().map((descriptor) => descriptor.name)).toEqual([
            "notes.md",
            "config.json"
        ]);
    });

    it("accumulates repeated drops when multiple files are allowed", () => {
        let component = new FileDropZone({
            accept: [".md", ".json"],
            multiple: true
        });
        let markdownFile = createFile("notes.md", "text/markdown", "hello");
        let jsonFile = createFile("config.json", "application/json", "{}");

        expect(component.requestDropFiles([markdownFile], "drag")).toBe(true);
        expect(component.requestDropFiles([jsonFile], "drag")).toBe(true);
        expect(component.requestDropFiles([jsonFile], "drag")).toBe(true);

        expect(component.getDroppedFiles()).toEqual([markdownFile, jsonFile]);
        expect(component.getDroppedFileDescriptors().map((descriptor) => descriptor.name)).toEqual([
            "notes.md",
            "config.json"
        ]);
    });

    it("rejects unsupported file payloads without storing files", () => {
        let component = new FileDropZone({
            accept: [".md"],
            multiple: false,
            maxSizeBytes: 2
        });

        expect(component.requestDropFiles([
            createFile("a.md"),
            createFile("b.md")
        ])).toBe(false);
        expect(component.getRejectReason()).toBe(FILE_DROP_ZONE_REJECT_MULTIPLE);

        component.setMultiple(true);
        expect(component.requestDropFiles([createFile("large.md", "text/markdown", "data")])).toBe(false);
        expect(component.getRejectReason()).toBe(FILE_DROP_ZONE_REJECT_SIZE);

        component.setMaxSizeBytes(100);
        expect(component.requestDropFiles([createFile("image.png", "image/png")])).toBe(false);
        expect(component.getRejectReason()).toBe(FILE_DROP_ZONE_REJECT_TYPE);
        expect(component.getDragState()).toBe(FILE_DROP_ZONE_STATE_REJECTED);
        expect(component.getDroppedFiles()).toEqual([]);
    });

    it("allows optimistic hover for file drags before browser exposes file descriptors", () => {
        let component = new FileDropZone({
            accept: [".md"]
        });

        expect(component.canDropPayload({
            name: "native:files",
            files: [],
            descriptors: [],
            types: ["Files"]
        })).toBe(true);
        expect(component.showDropPayloadFeedback({
            name: "native:files",
            files: [],
            descriptors: [],
            types: ["Files"]
        })).toBe(true);
        expect(component.getDragState()).toBe(FILE_DROP_ZONE_STATE_OVER);
    });

});
