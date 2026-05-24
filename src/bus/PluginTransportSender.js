import {
    resolveBusMessageFamily,
    resolveBusMessageName,
    resolveBusMessageRoom
} from "./BusMessageDescriptor";
import {normalizeTransportMessageDescriptors} from "./TransportMessageDescriptor";
import {resolvePluginId} from "./PluginIdentity";
import {resolvePluginInstanceId} from "./PluginInstanceIdentity";

function resolveObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value)
        ? value
        : null;
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolvePublishDescriptors(input = null) {
    return normalizeTransportMessageDescriptors(input);
}

function isSamePluginTransportSource(left = null, right = null) {
    let leftSource = resolvePluginTransportSource(left);
    let rightSource = resolvePluginTransportSource(right);

    return leftSource != null
        && rightSource != null
        && leftSource.pluginId === rightSource.pluginId
        && leftSource.instanceId === rightSource.instanceId;
}

export function resolvePluginTransportSource(plugin = null) {
    let pluginId = resolvePluginId(plugin);
    let instanceId = resolvePluginInstanceId(plugin);

    if (instanceId == null && plugin != null && typeof plugin === "object") {
        instanceId = resolveString(plugin.instanceId);
    }

    if (pluginId == null || instanceId == null) {
        return null;
    }

    return {
        pluginId: pluginId,
        instanceId: instanceId
    };
}

export default class PluginTransportSender {

    constructor(sender, publishDescriptors = {}, {
        source = null
    } = {}) {
        this.sender = sender || null;
        this.publishDescriptors = resolvePublishDescriptors(publishDescriptors);
        this.source = resolvePluginTransportSource(source);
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

    sendRawMessage(message) {
        if (this.sender == null || typeof this.sender.sendMessage !== "function") {
            return;
        }

        this.sender.sendMessage(message);
    }

    enrichMessage(message) {
        let messageName = resolveBusMessageName(message);
        if (messageName == null) {
            return message;
        }

        let descriptor = this.publishDescriptors[messageName];
        let nextFamily = resolveBusMessageFamily(message);
        let nextRoom = resolveBusMessageRoom(message);
        let descriptorFamily = descriptor != null && typeof descriptor.family === "string" && descriptor.family.length > 0
            ? descriptor.family
            : null;
        let descriptorRoom = descriptor != null && typeof descriptor.room === "string" && descriptor.room.length > 0
            ? descriptor.room
            : null;
        let descriptorSemantic = descriptor != null && typeof descriptor.semantic === "string" && descriptor.semantic.length > 0
            ? descriptor.semantic
            : null;
        let descriptorTransient = descriptor != null && typeof descriptor.transient === "boolean"
            ? descriptor.transient
            : null;
        let nextMessage = resolveObject(message);
        let body = resolveObject(nextMessage != null ? nextMessage.body : null);
        let meta = resolveObject(body != null ? body.meta : null);
        let hasExplicitSource = meta != null && typeof meta.source !== "undefined";
        let shouldNormalizeSource = this.source != null && hasExplicitSource;
        if (shouldNormalizeSource && !isSamePluginTransportSource(meta.source, this.source)) {
            throw new Error("Plugin transport message source must match runtime source");
        }

        let shouldAddFamily = nextFamily == null && descriptorFamily != null;
        let shouldAddRoom = nextRoom == null && descriptorRoom != null;
        let shouldAddSemantic = body != null && typeof body.semantic === "undefined" && descriptorSemantic != null;
        let shouldAddTransient = body != null && typeof body.transient === "undefined" && descriptorTransient != null;
        let shouldAddSource = this.source != null
            && body != null
            && (typeof body.meta === "undefined" || (meta != null && !hasExplicitSource));

        if (!shouldAddFamily
            && !shouldAddRoom
            && !shouldAddSemantic
            && !shouldAddTransient
            && !shouldAddSource
            && !shouldNormalizeSource) {
            return message;
        }

        if (nextMessage == null || body == null) {
            return message;
        }

        let nextBody = {
            ...body
        };
        if (shouldAddFamily) {
            nextBody.family = descriptorFamily;
        }
        if (shouldAddRoom) {
            nextBody.room = descriptorRoom;
        }
        if (shouldAddSemantic) {
            nextBody.semantic = descriptorSemantic;
        }
        if (shouldAddTransient) {
            nextBody.transient = descriptorTransient;
        }
        if (shouldAddSource && typeof nextBody.meta === "undefined") {
            nextBody.meta = {
                source: this.source
            };
        } else if ((shouldAddSource || shouldNormalizeSource) && resolveObject(nextBody.meta) != null) {
            nextBody.meta = {
                ...nextBody.meta,
                source: this.source
            };
        }

        return {
            ...nextMessage,
            body: nextBody
        };
    }

}
