export const DND_NATIVE_FILES_PAYLOAD_NAME = "native:files";
export const DND_PAYLOAD_KIND_NATIVE_FILES = "native-files";

function toArray(list) {
    if (list == null) {
        return [];
    }
    if (Array.isArray(list)) {
        return list.slice();
    }

    let result = [];
    let length = Number.isInteger(list.length) ? list.length : 0;
    for (let i = 0; i < length; i++) {
        result.push(list[i]);
    }
    return result;
}

function normalizeFileName(file, index) {
    return file != null && typeof file.name === "string" && file.name.length > 0
        ? file.name
        : "file-" + index;
}

function normalizeFileType(file) {
    return file != null && typeof file.type === "string"
        ? file.type
        : "";
}

function normalizeFileSize(file) {
    return file != null && Number.isFinite(file.size) && file.size >= 0
        ? file.size
        : 0;
}

function normalizeFileLastModified(file) {
    return file != null && Number.isFinite(file.lastModified)
        ? file.lastModified
        : null;
}

function normalizeFileRelativePath(file) {
    return file != null && typeof file.webkitRelativePath === "string" && file.webkitRelativePath.length > 0
        ? file.webkitRelativePath
        : null;
}

function createFileIdentity(file) {
    if (file == null) {
        return null;
    }
    let lastModified = normalizeFileLastModified(file);
    let relativePath = normalizeFileRelativePath(file);
    return [
        relativePath != null ? relativePath : "",
        typeof file.name === "string" ? file.name : "",
        normalizeFileSize(file),
        normalizeFileType(file),
        lastModified != null ? lastModified : ""
    ].join("\u0000");
}

function appendUniqueFile(files, file) {
    if (file == null) {
        return false;
    }

    let identity = createFileIdentity(file);
    for (let i = 0; i < files.length; i++) {
        if (files[i] === file) {
            return false;
        }
        if (identity != null && createFileIdentity(files[i]) === identity) {
            return false;
        }
    }

    files.push(file);
    return true;
}

export function createNativeFileDescriptor(file, index = 0) {
    let descriptor = {
        name: normalizeFileName(file, index),
        size: normalizeFileSize(file),
        type: normalizeFileType(file)
    };
    let lastModified = normalizeFileLastModified(file);
    if (lastModified != null) {
        descriptor.lastModified = lastModified;
    }
    let relativePath = normalizeFileRelativePath(file);
    if (relativePath != null) {
        descriptor.relativePath = relativePath;
    }
    return descriptor;
}

export function listDataTransferTypes(dataTransfer = null) {
    return toArray(dataTransfer != null ? dataTransfer.types : null)
        .filter((type) => typeof type === "string");
}

export function listDataTransferFiles(dataTransfer = null) {
    let files = [];
    toArray(dataTransfer != null ? dataTransfer.files : null).forEach((file) => appendUniqueFile(files, file));
    let items = toArray(dataTransfer != null ? dataTransfer.items : null);

    for (let i = 0; i < items.length; i++) {
        let item = items[i];
        if (item == null || item.kind !== "file" || typeof item.getAsFile !== "function") {
            continue;
        }
        let file = item.getAsFile();
        appendUniqueFile(files, file);
    }

    return files;
}

function getDataTransferItemEntry(item) {
    if (item == null || item.kind !== "file") {
        return null;
    }

    let entryFactory = typeof item.webkitGetAsEntry === "function"
        ? item.webkitGetAsEntry
        : item.getAsEntry;
    if (typeof entryFactory !== "function") {
        return null;
    }

    try {
        return entryFactory.call(item);
    } catch (e) {
        return null;
    }
}

export function listDataTransferFileEntries(dataTransfer = null) {
    let entries = [];
    let items = toArray(dataTransfer != null ? dataTransfer.items : null);

    for (let i = 0; i < items.length; i++) {
        let entry = getDataTransferItemEntry(items[i]);
        if (entry != null && entry.isFile === true && typeof entry.file === "function") {
            entries.push(entry);
        }
    }

    return entries;
}

function readFileEntry(entry) {
    return new Promise((resolve) => {
        if (entry == null || typeof entry.file !== "function") {
            resolve(null);
            return;
        }

        try {
            entry.file(
                (file) => resolve(file != null ? file : null),
                () => resolve(null)
            );
        } catch (e) {
            resolve(null);
        }
    });
}

export function hasNativeFileDataTransfer(dataTransfer = null) {
    if (dataTransfer == null) {
        return false;
    }

    if (listDataTransferFiles(dataTransfer).length > 0) {
        return true;
    }

    let items = toArray(dataTransfer.items);
    for (let i = 0; i < items.length; i++) {
        if (items[i] != null && items[i].kind === "file") {
            return true;
        }
    }

    return listDataTransferTypes(dataTransfer).indexOf("Files") !== -1;
}

export function createNativeFilesPayload(dataTransfer = null) {
    if (!hasNativeFileDataTransfer(dataTransfer)) {
        return null;
    }

    let files = listDataTransferFiles(dataTransfer);
    let descriptors = files.map((file, index) => createNativeFileDescriptor(file, index));
    return {
        kind: DND_PAYLOAD_KIND_NATIVE_FILES,
        name: DND_NATIVE_FILES_PAYLOAD_NAME,
        files: files,
        descriptors: descriptors,
        fileCount: descriptors.length,
        types: listDataTransferTypes(dataTransfer),
        dataTransfer: dataTransfer
    };
}

export function completeNativeFilesPayload(payload = null) {
    if (!isNativeFilesPayload(payload)) {
        return payload;
    }

    let entries = listDataTransferFileEntries(payload.dataTransfer);
    if (entries.length < 1) {
        return payload;
    }

    let files = [];
    toArray(payload.files).forEach((file) => appendUniqueFile(files, file));

    return Promise.all(entries.map((entry) => readFileEntry(entry)))
        .then((entryFiles) => {
            entryFiles.forEach((file) => appendUniqueFile(files, file));
            let descriptors = files.map((file, index) => createNativeFileDescriptor(file, index));
            return Object.assign({}, payload, {
                files: files,
                descriptors: descriptors,
                fileCount: descriptors.length
            });
        });
}

export function isNativeFilesPayload(payload = null) {
    return payload != null
        && payload.kind === DND_PAYLOAD_KIND_NATIVE_FILES
        && payload.name === DND_NATIVE_FILES_PAYLOAD_NAME;
}
