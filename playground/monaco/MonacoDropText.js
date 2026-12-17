export const MONACO_NATIVE_DROP_SOURCE = "yoomount.native-text-drop";

function isNonEmptyString(value) {
    return typeof value === "string" && value.length > 0;
}

function isFiniteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
}

export function resolveNativeTextDropPayload(dataTransfer = null) {
    if (dataTransfer == null || typeof dataTransfer.getData !== "function") {
        return null;
    }

    let formats = ["text/html", "text/plain", "Text"];
    for (let i = 0; i < formats.length; i++) {
        let value = dataTransfer.getData(formats[i]);
        if (isNonEmptyString(value)) {
            return value;
        }
    }
    return null;
}

export function normalizeMonacoPosition(position = null) {
    if (position == null || typeof position !== "object") {
        return null;
    }
    let lineNumber = position.lineNumber;
    let column = position.column;
    if (!Number.isInteger(lineNumber) || lineNumber < 1 || !Number.isInteger(column) || column < 1) {
        return null;
    }
    return {
        lineNumber: lineNumber,
        column: column
    };
}

export function resolveMonacoDropPosition(editor = null, event = null) {
    if (editor == null || typeof editor.getTargetAtClientPoint !== "function" || event == null) {
        return null;
    }
    if (!isFiniteNumber(event.clientX) || !isFiniteNumber(event.clientY)) {
        return null;
    }
    let target = editor.getTargetAtClientPoint(event.clientX, event.clientY);
    return normalizeMonacoPosition(target != null ? target.position : null);
}

export function resolveTextEndPosition(startPosition, text) {
    let position = normalizeMonacoPosition(startPosition);
    if (position == null || typeof text !== "string") {
        return position;
    }

    let lines = text.split(/\r\n|\r|\n/);
    if (lines.length < 2) {
        return {
            lineNumber: position.lineNumber,
            column: position.column + text.length
        };
    }

    return {
        lineNumber: position.lineNumber + lines.length - 1,
        column: lines[lines.length - 1].length + 1
    };
}

function createRange(monacoApi, position) {
    if (monacoApi != null && typeof monacoApi.Range === "function") {
        return new monacoApi.Range(position.lineNumber, position.column, position.lineNumber, position.column);
    }
    return {
        startLineNumber: position.lineNumber,
        startColumn: position.column,
        endLineNumber: position.lineNumber,
        endColumn: position.column
    };
}

function createSelection(monacoApi, position) {
    if (monacoApi != null && typeof monacoApi.Selection === "function") {
        return new monacoApi.Selection(position.lineNumber, position.column, position.lineNumber, position.column);
    }
    return createRange(monacoApi, position);
}

export function insertMonacoDroppedText(editor = null, monacoApi = null, text = null, event = null) {
    if (editor == null || typeof editor.executeEdits !== "function" || !isNonEmptyString(text)) {
        return false;
    }

    let position = resolveMonacoDropPosition(editor, event);
    if (position == null && typeof editor.getPosition === "function") {
        position = normalizeMonacoPosition(editor.getPosition());
    }
    if (position == null) {
        return false;
    }

    let endPosition = resolveTextEndPosition(position, text);
    let range = createRange(monacoApi, position);
    let selection = createSelection(monacoApi, endPosition);

    if (typeof editor.pushUndoStop === "function") {
        editor.pushUndoStop();
    }

    let edited = editor.executeEdits(MONACO_NATIVE_DROP_SOURCE, [{
        range: range,
        text: text,
        forceMoveMarkers: true
    }], [selection]);

    if (edited !== false) {
        if (typeof editor.setPosition === "function") {
            editor.setPosition(endPosition, MONACO_NATIVE_DROP_SOURCE);
        }
        if (typeof editor.focus === "function") {
            editor.focus();
        }
    }

    if (typeof editor.pushUndoStop === "function") {
        editor.pushUndoStop();
    }

    return edited !== false;
}
