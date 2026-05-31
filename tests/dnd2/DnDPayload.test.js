import {describe, expect, it} from "vitest";
import {
    completeNativeFilesPayload,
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

    it("collects native files from DataTransfer items as well as files", () => {
        let first = new File(["one"], "one.md", {type: "text/markdown"});
        let second = new File(["two"], "two.json", {type: "application/json"});
        let payload = createNativeFilesPayload({
            types: ["Files"],
            files: [first],
            items: [{
                kind: "file",
                getAsFile() {
                    return first;
                }
            }, {
                kind: "file",
                getAsFile() {
                    return second;
                }
            }]
        });

        expect(payload.files).toEqual([first, second]);
        expect(payload.fileCount).toBe(2);
        expect(payload.descriptors.map((descriptor) => descriptor.name)).toEqual(["one.md", "two.json"]);
    });

    it("completes native payloads from browser file entries", async () => {
        let first = new File(["one"], "one.md", {type: "text/markdown"});
        let second = new File(["two"], "two.json", {type: "application/json"});
        let payload = createNativeFilesPayload({
            types: ["Files"],
            files: [first],
            items: [{
                kind: "file",
                getAsFile() {
                    return first;
                },
                webkitGetAsEntry() {
                    return {
                        isFile: true,
                        file(callback) {
                            callback(first);
                        }
                    };
                }
            }, {
                kind: "file",
                getAsFile() {
                    return null;
                },
                webkitGetAsEntry() {
                    return {
                        isFile: true,
                        file(callback) {
                            callback(second);
                        }
                    };
                }
            }]
        });

        expect(payload.files).toEqual([first]);

        let completedPayload = await completeNativeFilesPayload(payload);

        expect(completedPayload.files).toEqual([first, second]);
        expect(completedPayload.fileCount).toBe(2);
        expect(completedPayload.descriptors.map((descriptor) => descriptor.name)).toEqual(["one.md", "two.json"]);
    });

});
