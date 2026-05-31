import DropZoneProgram from "./DropZoneProgram";
import {DND_NATIVE_FILES_PAYLOAD_NAME, isNativeFilesPayload} from "./DnDPayload.js";

export default class FileDropZoneDropProgram extends DropZoneProgram {

    getAcceptable() {
        return [DND_NATIVE_FILES_PAYLOAD_NAME];
    }

    dropPayloadCondition(payload, toDropzoneComponent) {
        return isNativeFilesPayload(payload)
            && toDropzoneComponent != null
            && typeof toDropzoneComponent.canDropPayload === "function"
            && toDropzoneComponent.canDropPayload(payload);
    }

    dropPayload(payload, toDropzoneComponent) {
        return isNativeFilesPayload(payload)
            && toDropzoneComponent != null
            && typeof toDropzoneComponent.requestDropPayload === "function"
            && toDropzoneComponent.requestDropPayload(payload, {source: "drag"});
    }

    insertPayloadFeedback(payload, toDropzoneComponent) {
        if (toDropzoneComponent != null && typeof toDropzoneComponent.showDropPayloadFeedback === "function") {
            toDropzoneComponent.showDropPayloadFeedback(payload);
        }
    }

    removePayloadFeedback(payload, toDropzoneComponent) {
        if (toDropzoneComponent != null && typeof toDropzoneComponent.clearDropPayloadFeedback === "function") {
            toDropzoneComponent.clearDropPayloadFeedback(payload);
        }
    }

    insertPayloadProhibitedFeedback(payload, toDropzoneComponent) {
        if (toDropzoneComponent != null && typeof toDropzoneComponent.showDropPayloadRejected === "function") {
            toDropzoneComponent.showDropPayloadRejected(payload);
        }
    }

}
