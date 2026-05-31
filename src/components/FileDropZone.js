import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import FileDropZoneUI from "./ui/FileDropZoneUI";
import FileDropZoneModel, {
    createFileDropDescriptor,
    createFileDropZoneStateConfig,
    FILE_DROP_ZONE_REJECT_EMPTY,
    FILE_DROP_ZONE_REJECT_MULTIPLE,
    FILE_DROP_ZONE_REJECT_SIZE,
    FILE_DROP_ZONE_REJECT_TYPE,
    FILE_DROP_ZONE_STATE_DROPPED,
    FILE_DROP_ZONE_STATE_IDLE,
    FILE_DROP_ZONE_STATE_OVER,
    FILE_DROP_ZONE_STATE_REJECTED,
    isFileDropDescriptorAccepted
} from "./FileDropZoneModel";
import {DND_NATIVE_FILES_PAYLOAD_NAME, DND_PAYLOAD_KIND_NATIVE_FILES} from "../dnd2/DnDPayload.js";

export const FILE_DROP_ZONE_FILES_DROPPED = "FILE_DROP_ZONE_FILES_DROPPED";

function resolveStateConfig(input = null) {
    if (input != null && typeof input === "object" && input.state != null && typeof input.state === "object") {
        return input.state;
    }
    return input != null && typeof input === "object" ? input : null;
}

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

function normalizePayloadDescriptors(payload = null) {
    if (payload == null || typeof payload !== "object") {
        return [];
    }
    if (Array.isArray(payload.descriptors) && payload.descriptors.length > 0) {
        return payload.descriptors.slice();
    }
    return toArray(payload.files).map((file, index) => createFileDropDescriptor(file, index));
}

function createDescriptorIdentity(descriptor = null, index = 0) {
    if (descriptor == null || typeof descriptor !== "object") {
        return "descriptor-" + index;
    }
    return [
        descriptor.relativePath != null ? descriptor.relativePath : "",
        descriptor.name != null ? descriptor.name : "",
        Number.isFinite(descriptor.size) ? descriptor.size : "",
        descriptor.type != null ? descriptor.type : "",
        descriptor.lastModified != null ? descriptor.lastModified : ""
    ].join("\u0000");
}

function mergeByIdentity(currentItems = [], newItems = [], identityFactory) {
    let merged = [];
    let identities = new Set();

    currentItems.concat(newItems).forEach((item, index) => {
        if (item == null) {
            return;
        }
        let identity = identityFactory(item, index);
        if (identities.has(identity)) {
            return;
        }
        identities.add(identity);
        merged.push(item);
    });

    return merged;
}

function mergeFiles(currentFiles = [], newFiles = []) {
    return mergeByIdentity(
        toArray(currentFiles),
        toArray(newFiles),
        (file, index) => createDescriptorIdentity(createFileDropDescriptor(file, index), index)
    );
}

function mergeDescriptors(currentDescriptors = [], newDescriptors = []) {
    return mergeByIdentity(
        toArray(currentDescriptors),
        toArray(newDescriptors),
        (descriptor, index) => createDescriptorIdentity(descriptor, index)
    );
}

function createFilesPayload(files = []) {
    let normalizedFiles = toArray(files).filter((file) => file != null);
    return {
        kind: DND_PAYLOAD_KIND_NATIVE_FILES,
        name: DND_NATIVE_FILES_PAYLOAD_NAME,
        files: normalizedFiles,
        descriptors: normalizedFiles.map((file, index) => createFileDropDescriptor(file, index)),
        fileCount: normalizedFiles.length,
        types: ["Files"]
    };
}

export default class FileDropZone extends Container {

    constructor(data = {}) {
        super();
        this.name = "FileDropZone";
        this.model = null;
        this.lastFiles = [];
        this.setUI(FileDropZoneUI.createUi(this));
        this.modelHandler = new ModelHandler(this);
        this.addPropertyChangeListener(this.modelHandler);
        this.setModel(new FileDropZoneModel());
        this.applyStateConfig(resolveStateConfig(data));
    }

    getModel() {
        return this.model;
    }

    setModel(model) {
        if (model == null || typeof model.addStateChangedListener !== "function") {
            return false;
        }

        let oldValue = this.model;
        if (oldValue === model) {
            return false;
        }

        this.model = model;
        let event = new PropertyEvent(this, "MODEL_CHANGED", oldValue, model);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    applyStateConfig(state = null) {
        let model = this.getModel();
        return model != null && typeof model.applyStateConfig === "function"
            ? model.applyStateConfig(state)
            : false;
    }

    setMultiple(value) {
        return this.getModel().setMultiple(value);
    }

    isMultiple() {
        return this.getModel().isMultiple();
    }

    setAccept(value = null) {
        return this.getModel().setAccept(value);
    }

    getAccept() {
        return this.getModel().getAccept();
    }

    setMaxSizeBytes(value = null) {
        return this.getModel().setMaxSizeBytes(value);
    }

    getMaxSizeBytes() {
        return this.getModel().getMaxSizeBytes();
    }

    setDragState(state, rejectReason = null) {
        return this.getModel().setDragState(state, rejectReason);
    }

    getDragState() {
        return this.getModel().getDragState();
    }

    getRejectReason() {
        return this.getModel().getRejectReason();
    }

    getDroppedFileDescriptors() {
        return this.getModel().getFileDescriptors();
    }

    getDroppedFiles() {
        return this.lastFiles.slice();
    }

    clearDroppedFiles() {
        let oldValue = {
            files: this.getDroppedFiles(),
            descriptors: this.getDroppedFileDescriptors()
        };
        this.lastFiles = [];
        this.getModel().setFileDescriptors([]);
        this.setDragState(FILE_DROP_ZONE_STATE_IDLE);
        let event = new PropertyEvent(this, FILE_DROP_ZONE_FILES_DROPPED, oldValue, {
            files: [],
            descriptors: [],
            source: "clear"
        });
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    validatePayload(payload = null, {requireFiles = false} = {}) {
        let descriptors = normalizePayloadDescriptors(payload);
        if (descriptors.length < 1) {
            return {
                accepted: requireFiles !== true,
                reason: requireFiles === true ? FILE_DROP_ZONE_REJECT_EMPTY : null,
                descriptors: []
            };
        }

        if (!this.isMultiple() && descriptors.length > 1) {
            return {
                accepted: false,
                reason: FILE_DROP_ZONE_REJECT_MULTIPLE,
                descriptors: descriptors
            };
        }

        let maxSizeBytes = this.getMaxSizeBytes();
        if (maxSizeBytes != null) {
            for (let i = 0; i < descriptors.length; i++) {
                if (Number.isFinite(descriptors[i].size) && descriptors[i].size > maxSizeBytes) {
                    return {
                        accepted: false,
                        reason: FILE_DROP_ZONE_REJECT_SIZE,
                        descriptors: descriptors
                    };
                }
            }
        }

        let accept = this.getAccept();
        for (let i = 0; i < descriptors.length; i++) {
            if (!isFileDropDescriptorAccepted(descriptors[i], accept)) {
                return {
                    accepted: false,
                    reason: FILE_DROP_ZONE_REJECT_TYPE,
                    descriptors: descriptors
                };
            }
        }

        return {
            accepted: true,
            reason: null,
            descriptors: descriptors
        };
    }

    canDropPayload(payload = null) {
        return this.validatePayload(payload).accepted === true;
    }

    showDropPayloadFeedback(payload = null) {
        let validation = this.validatePayload(payload);
        return validation.accepted
            ? this.setDragState(FILE_DROP_ZONE_STATE_OVER)
            : this.setDragState(FILE_DROP_ZONE_STATE_REJECTED, validation.reason);
    }

    showDropPayloadRejected(payload = null) {
        let validation = this.validatePayload(payload);
        return this.setDragState(FILE_DROP_ZONE_STATE_REJECTED, validation.reason);
    }

    clearDropPayloadFeedback() {
        let state = this.getDragState();
        if (state !== FILE_DROP_ZONE_STATE_OVER && state !== FILE_DROP_ZONE_STATE_REJECTED) {
            return false;
        }
        return this.setDragState(FILE_DROP_ZONE_STATE_IDLE);
    }

    requestDropFiles(files = [], source = "input") {
        return this.requestDropPayload(createFilesPayload(files), {source});
    }

    requestDropPayload(payload = null, {source = "drag"} = {}) {
        let validation = this.validatePayload(payload, {requireFiles: true});
        if (!validation.accepted) {
            this.setDragState(FILE_DROP_ZONE_STATE_REJECTED, validation.reason);
            return false;
        }

        let oldValue = {
            files: this.getDroppedFiles(),
            descriptors: this.getDroppedFileDescriptors()
        };
        let nextFiles = toArray(payload.files).filter((file) => file != null);
        let nextDescriptors = validation.descriptors;
        if (this.isMultiple()) {
            nextFiles = mergeFiles(oldValue.files, nextFiles);
            nextDescriptors = mergeDescriptors(oldValue.descriptors, nextDescriptors);
        }

        this.lastFiles = nextFiles;
        this.getModel().setFileDescriptors(nextDescriptors);
        this.setDragState(FILE_DROP_ZONE_STATE_DROPPED);
        let newValue = {
            files: this.getDroppedFiles(),
            descriptors: this.getDroppedFileDescriptors(),
            source: source
        };
        let event = new PropertyEvent(this, FILE_DROP_ZONE_FILES_DROPPED, oldValue, newValue);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveStateConfig(object));
    }

    getStateEnvironment() {
        return createFileDropZoneStateConfig(this.getModel());
    }

    toConfig() {
        let env = super.toConfig();
        let state = this.getStateEnvironment();
        if (state != null) {
            env.state = state;
        }
        return env;
    }

}

class ModelHandler {

    constructor(component) {
        this.component = component;
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === "MODEL_CHANGED") {
            let oldModel = propertyEvent.getOldValue();
            if (oldModel != null && typeof oldModel.removeStateChangedListener === "function") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            if (newModel != null && typeof newModel.addStateChangedListener === "function") {
                newModel.addStateChangedListener(this);
            }
        }
        this.transform();
    }

    stateChanged() {
        this.transform();
    }

    transform() {
        if (this.component.getUI() != null) {
            this.component.transform(this.component);
        }
    }

}
