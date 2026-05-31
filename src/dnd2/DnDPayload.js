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
    let files = toArray(dataTransfer != null ? dataTransfer.files : null)
        .filter((file) => file != null);
    let items = toArray(dataTransfer != null ? dataTransfer.items : null);

    for (let i = 0; i < items.length; i++) {
        let item = items[i];
        if (item == null || item.kind !== "file" || typeof item.getAsFile !== "function") {
            continue;
        }
        let file = item.getAsFile();
        if (file != null && files.indexOf(file) === -1) {
            files.push(file);
        }
    }

    return files;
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

export function isNativeFilesPayload(payload = null) {
    return payload != null
        && payload.kind === DND_PAYLOAD_KIND_NATIVE_FILES
        && payload.name === DND_NATIVE_FILES_PAYLOAD_NAME;
}
