import AbstractModel from "./AbstractModel";
import {createNativeFileDescriptor} from "../dnd2/DnDPayload.js";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function cloneDescriptor(descriptor = null) {
    if (descriptor == null || typeof descriptor !== "object") {
        return null;
    }

    let result = {};
    for (let key of Object.getOwnPropertyNames(descriptor)) {
        let value = descriptor[key];
        if (value != null && typeof value === "object") {
            continue;
        }
        result[key] = value;
    }
    return result;
}

function normalizeString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export const FILE_DROP_ZONE_STATE_IDLE = "idle";
export const FILE_DROP_ZONE_STATE_OVER = "over";
export const FILE_DROP_ZONE_STATE_REJECTED = "rejected";
export const FILE_DROP_ZONE_STATE_DROPPED = "dropped";

export const FILE_DROP_ZONE_REJECT_MULTIPLE = "multiple";
export const FILE_DROP_ZONE_REJECT_SIZE = "size";
export const FILE_DROP_ZONE_REJECT_TYPE = "type";
export const FILE_DROP_ZONE_REJECT_EMPTY = "empty";

export function normalizeFileDropZoneState(value) {
    return value === FILE_DROP_ZONE_STATE_OVER
        || value === FILE_DROP_ZONE_STATE_REJECTED
        || value === FILE_DROP_ZONE_STATE_DROPPED
        ? value
        : FILE_DROP_ZONE_STATE_IDLE;
}

export function normalizeFileDropAccept(value = null) {
    let source = typeof value === "string"
        ? value.split(",")
        : Array.isArray(value)
            ? value
            : [];
    let result = [];
    for (let i = 0; i < source.length; i++) {
        let item = normalizeString(source[i]);
        if (item == null) {
            continue;
        }
        let normalized = item.trim().toLowerCase();
        if (normalized.length > 0 && result.indexOf(normalized) === -1) {
            result.push(normalized);
        }
    }
    return result;
}

export function normalizeFileDropMaxSizeBytes(value = null) {
    return Number.isFinite(value) && value >= 0
        ? value
        : null;
}

export function createFileDropDescriptor(file, index = 0) {
    return createNativeFileDescriptor(file, index);
}

export function cloneFileDropDescriptors(descriptors = []) {
    if (!Array.isArray(descriptors)) {
        return [];
    }
    return descriptors
        .map((descriptor) => cloneDescriptor(descriptor))
        .filter(Boolean);
}

export function createFileDropZoneStateConfig(model = null) {
    if (model == null) {
        return null;
    }

    let result = {
        multiple: model.isMultiple(),
        accept: model.getAccept(),
        files: model.getFileDescriptors()
    };
    let maxSizeBytes = model.getMaxSizeBytes();
    if (maxSizeBytes != null) {
        result.maxSizeBytes = maxSizeBytes;
    }
    return result;
}

export function matchesFileDropAcceptToken(descriptor, token) {
    if (descriptor == null || typeof token !== "string" || token.length < 1) {
        return false;
    }

    let name = normalizeString(descriptor.name);
    let type = typeof descriptor.type === "string" ? descriptor.type.toLowerCase() : "";
    if (token.charAt(0) === ".") {
        return name != null && name.toLowerCase().endsWith(token);
    }
    if (token.endsWith("/*")) {
        let family = token.substring(0, token.length - 1);
        return type.startsWith(family);
    }
    return type === token;
}

export function isFileDropDescriptorAccepted(descriptor, accept = []) {
    let tokens = normalizeFileDropAccept(accept);
    if (tokens.length < 1) {
        return true;
    }
    for (let i = 0; i < tokens.length; i++) {
        if (matchesFileDropAcceptToken(descriptor, tokens[i])) {
            return true;
        }
    }
    return false;
}

export default class FileDropZoneModel extends AbstractModel {

    constructor(data = {}) {
        super();
        this.multiple = false;
        this.accept = [];
        this.maxSizeBytes = null;
        this.state = FILE_DROP_ZONE_STATE_IDLE;
        this.rejectReason = null;
        this.files = [];
        this.applyStateConfig(data);
    }

    applyStateConfig(data = null) {
        if (data == null || typeof data !== "object") {
            return false;
        }
        if (hasOwn(data, "multiple")) {
            this.setMultiple(data.multiple);
        }
        if (hasOwn(data, "accept")) {
            this.setAccept(data.accept);
        }
        if (hasOwn(data, "maxSizeBytes")) {
            this.setMaxSizeBytes(data.maxSizeBytes);
        }
        if (hasOwn(data, "files")) {
            this.setFileDescriptors(data.files);
        }
        return true;
    }

    setMultiple(value) {
        let normalized = value === true;
        if (this.multiple === normalized) {
            return false;
        }
        this.multiple = normalized;
        this.fireStateChanged();
        return true;
    }

    isMultiple() {
        return this.multiple === true;
    }

    setAccept(value = null) {
        let normalized = normalizeFileDropAccept(value);
        if (JSON.stringify(this.accept) === JSON.stringify(normalized)) {
            return false;
        }
        this.accept = normalized;
        this.fireStateChanged();
        return true;
    }

    getAccept() {
        return this.accept.slice();
    }

    setMaxSizeBytes(value = null) {
        let normalized = normalizeFileDropMaxSizeBytes(value);
        if (this.maxSizeBytes === normalized) {
            return false;
        }
        this.maxSizeBytes = normalized;
        this.fireStateChanged();
        return true;
    }

    getMaxSizeBytes() {
        return this.maxSizeBytes;
    }

    setDragState(state, rejectReason = null) {
        let normalized = normalizeFileDropZoneState(state);
        let normalizedReason = normalized === FILE_DROP_ZONE_STATE_REJECTED
            ? normalizeString(rejectReason)
            : null;
        if (this.state === normalized && this.rejectReason === normalizedReason) {
            return false;
        }
        this.state = normalized;
        this.rejectReason = normalizedReason;
        this.fireStateChanged();
        return true;
    }

    getDragState() {
        return this.state;
    }

    getRejectReason() {
        return this.rejectReason;
    }

    setFileDescriptors(descriptors = []) {
        let normalized = cloneFileDropDescriptors(descriptors);
        if (JSON.stringify(this.files) === JSON.stringify(normalized)) {
            return false;
        }
        this.files = normalized;
        this.fireStateChanged();
        return true;
    }

    getFileDescriptors() {
        return cloneFileDropDescriptors(this.files);
    }

}
