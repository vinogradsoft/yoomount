import {resolveTransportMessageFamily} from "./TransportMessageDescriptor";

export const MESSAGE_ROUTING_POLICIES = Object.freeze({
    OWNER: "owner",
    FAN_OUT: "fan-out"
});

const OWNER_FAMILIES = new Set([
    "command",
    "request"
]);

const FAN_OUT_FAMILIES = new Set([
    "event",
    "fact"
]);

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function resolveMessageRoutingPolicy(descriptor = null) {
    if (descriptor != null && typeof descriptor === "object") {
        let routing = resolveString(descriptor.routing);
        if (routing === MESSAGE_ROUTING_POLICIES.OWNER || routing === MESSAGE_ROUTING_POLICIES.FAN_OUT) {
            return routing;
        }
    }

    let family = resolveTransportMessageFamily(descriptor);
    if (OWNER_FAMILIES.has(family)) {
        return MESSAGE_ROUTING_POLICIES.OWNER;
    }
    if (FAN_OUT_FAMILIES.has(family)) {
        return MESSAGE_ROUTING_POLICIES.FAN_OUT;
    }

    return null;
}

export function isOwnerRoutedMessage(descriptor = null) {
    return resolveMessageRoutingPolicy(descriptor) === MESSAGE_ROUTING_POLICIES.OWNER;
}

export function isFanOutMessage(descriptor = null) {
    return resolveMessageRoutingPolicy(descriptor) === MESSAGE_ROUTING_POLICIES.FAN_OUT;
}
