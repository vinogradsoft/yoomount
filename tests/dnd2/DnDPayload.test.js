import {describe, expect, it} from "vitest";
import {
    createNativeFileDescriptor,
    createNativeFilesPayload,
    DND_NATIVE_FILES_PAYLOAD_NAME,
    hasNativeFileDataTransfer,
    isNativeFilesPayload
} from "../../src/dnd2/DnDPayload.js";

describe("DnDPayload", () => {

    it("detects native file drags from browser DataTransfer metadata", () => {
        expect(hasNativeFileDataTransfer({types: ["Files"], files: []})).toBe(true);
        expect(hasNativeFileDataTransfer({items: [{kind: "file"}], files: []})).toBe(true);
        expect(hasNativeFileDataTransfer({types: ["text/plain"], files: []})).toBe(false);
    });

    it("creates replay-safe descriptors next to raw File objects", () => {
        let file = new File(["hello"], "hello.md", {
            type: "text/markdown",
            lastModified: 12
        });
        let payload = createNativeFilesPayload({
            types: ["Files"],
            files: [file]
        });

        expect(payload.name).toBe(DND_NATIVE_FILES_PAYLOAD_NAME);
        expect(isNativeFilesPayload(payload)).toBe(true);
        expect(payload.files).toEqual([file]);
        expect(payload.descriptors).toEqual([{
            name: "hello.md",
            size: 5,
            type: "text/markdown",
            lastModified: 12
        }]);
        expect(createNativeFileDescriptor({name: "a.txt", size: 1, type: "text/plain"})).toEqual({
            name: "a.txt",
            size: 1,
            type: "text/plain"
        });
    });

});
