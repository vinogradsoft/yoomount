import {
    resolveBusMessageFamily,
    resolveBusMessageName,
    resolveBusMessageRoom
} from "./BusMessageDescriptor";
import {normalizeTransportMessageDescriptors} from "./TransportMessageDescriptor";

function resolveObject(value) {
    return value != null && typeof value === "object"
        ? value
        : null;
}

function resolvePublishDescriptors(input = null) {
    return normalizeTransportMessageDescriptors(input);
}

export default class PluginTransportSender {

    constructor(sender, publishDescriptors = {}) {
        this.sender = sender || null;
        this.publishDescriptors = resolvePublishDescriptors(publishDescriptors);
    }

    getBus() {
        return this.sender != null && typeof this.sender.getBus === "function"
            ? this.sender.getBus()
            : null;
    }

    sendMessage(message) {
        if (this.sender == null || typeof this.sender.sendMessage !== "function") {
            return;
        }

        this.sender.sendMessage(this.enrichMessage(message));
    }

    enrichMessage(message) {
        let messageName = resolveBusMessageName(message);
        if (messageName == null) {
            return message;
        }

        let descriptor = this.publishDescriptors[messageName];
        if (descriptor == null || typeof descriptor !== "object") {
            return message;
        }

        let nextFamily = resolveBusMessageFamily(message);
        let nextRoom = resolveBusMessageRoom(message);
        let descriptorFamily = typeof descriptor.family === "string" && descriptor.family.length > 0
            ? descriptor.family
            : null;
        let descriptorRoom = typeof descriptor.room === "string" && descriptor.room.length > 0
            ? descriptor.room
            : null;

        if ((nextFamily != null || descriptorFamily == null)
            && (nextRoom != null || descriptorRoom == null)) {
            return message;
        }

        let nextMessage = resolveObject(message);
        let body = resolveObject(nextMessage != null ? nextMessage.body : null);
        if (nextMessage == null || body == null) {
            return message;
        }

        let nextBody = {
            ...body
        };
        if (nextFamily == null && descriptorFamily != null) {
            nextBody.family = descriptorFamily;
        }
        if (nextRoom == null && descriptorRoom != null) {
            nextBody.room = descriptorRoom;
        }

        return {
            ...nextMessage,
            body: nextBody
        };
    }

}
