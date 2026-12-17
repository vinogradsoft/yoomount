import {describe, expect, it, vi} from "vitest";
import {
    insertMonacoDroppedText,
    MONACO_NATIVE_DROP_SOURCE,
    resolveNativeTextDropPayload,
    resolveTextEndPosition
} from "../../playground/monaco/MonacoDropText.js";

class FakeRange {

    constructor(startLineNumber, startColumn, endLineNumber, endColumn) {
        this.startLineNumber = startLineNumber;
        this.startColumn = startColumn;
        this.endLineNumber = endLineNumber;
        this.endColumn = endColumn;
    }

}

class FakeSelection extends FakeRange {
}

function createDataTransfer(values = {}) {
    return {
        getData: vi.fn((format) => values[format] || "")
    };
}

describe("MonacoDropText", () => {

    it("prefers html payloads over plain text for native text drops", () => {
        let dataTransfer = createDataTransfer({
            "text/html": "<section>Hero</section>",
            "text/plain": "Hero"
        });

        expect(resolveNativeTextDropPayload(dataTransfer)).toBe("<section>Hero</section>");
        expect(dataTransfer.getData).toHaveBeenCalledWith("text/html");
    });

    it("falls back to plain text payloads", () => {
        expect(resolveNativeTextDropPayload(createDataTransfer({
            "text/plain": "<section>Hero</section>"
        }))).toBe("<section>Hero</section>");
    });

    it("computes end positions for multiline inserts", () => {
        expect(resolveTextEndPosition({
            lineNumber: 2,
            column: 5
        }, "a\nbc")).toEqual({
            lineNumber: 3,
            column: 3
        });
    });

    it("inserts dropped text through Monaco edits without snippet placeholders", () => {
        let text = '<section class="hero"><h1>Hero title</h1><p>Lead text</p></section>';
        let editor = {
            getTargetAtClientPoint: vi.fn(() => ({
                position: {
                    lineNumber: 4,
                    column: 2
                }
            })),
            executeEdits: vi.fn(() => true),
            pushUndoStop: vi.fn(),
            setPosition: vi.fn(),
            focus: vi.fn()
        };
        let monacoApi = {
            Range: FakeRange,
            Selection: FakeSelection
        };

        expect(insertMonacoDroppedText(editor, monacoApi, text, {
            clientX: 10,
            clientY: 20
        })).toBe(true);

        expect(editor.executeEdits).toHaveBeenCalledWith(MONACO_NATIVE_DROP_SOURCE, [{
            range: new FakeRange(4, 2, 4, 2),
            text: text,
            forceMoveMarkers: true
        }], [new FakeSelection(4, 2 + text.length, 4, 2 + text.length)]);
        expect(editor.executeEdits.mock.calls[0][1][0].text.endsWith("$0")).toBe(false);
        expect(editor.pushUndoStop).toHaveBeenCalledTimes(2);
        expect(editor.focus).toHaveBeenCalledTimes(1);
    });

});
