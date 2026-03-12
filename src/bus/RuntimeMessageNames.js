import {createJobMessage} from "./BusJobMessage";
import {
    ACTIVATE_DEFERRED_PLUGIN,
    DECLARE_PLUGIN_DEFINITION
} from "./DeferredPluginMessageNames";
import {
    SET_PLUGIN_ACCEPTING_MESSAGES,
    SET_PLUGIN_SUBSCRIPTIONS_ENABLED
} from "./PluginRuntimeMessageNames";

export {
    ACTIVATE_DEFERRED_PLUGIN,
    DECLARE_PLUGIN_DEFINITION
};

export const SESSION_INIT = "SESSION_INIT";
export const SESSION_FINAL = "SESSION_FINAL";
export const REGISTER_PLUGIN = "REGISTER_PLUGIN";
export const UPDATE_PLUGIN = "UPDATE_PLUGIN";

export const SESSION_START = "SESSION_START";
export const SESSION_END = "SESSION_END";
export const REGISTER_START = "REGISTER_START";
export const REGISTER_COMPLETE = "REGISTER_COMPLETE";
export const LOAD_ERROR = "LOAD_ERROR";
export const UPDATE_START = "UPDATE_START";
export const UPDATE_COMPLETE = "UPDATE_COMPLETE";

export const RUNTIME_MESSAGE_FAMILY = "runtime";
export const LIFECYCLE_POLICY_MESSAGE_FAMILY = "lifecycle-policy";
export const PLATFORM_PROVISIONING_ROOM = "platform.provisioning";
export const PLATFORM_LIFECYCLE_ROOM = "platform.lifecycle";

export const RUNTIME_MESSAGE_DESCRIPTORS = Object.freeze({
    [SESSION_INIT]: Object.freeze({
        family: RUNTIME_MESSAGE_FAMILY,
        room: PLATFORM_PROVISIONING_ROOM
    }),
    [SESSION_FINAL]: Object.freeze({
        family: RUNTIME_MESSAGE_FAMILY,
        room: PLATFORM_PROVISIONING_ROOM
    }),
    [REGISTER_PLUGIN]: Object.freeze({
        family: RUNTIME_MESSAGE_FAMILY,
        room: PLATFORM_PROVISIONING_ROOM
    }),
    [UPDATE_PLUGIN]: Object.freeze({
        family: RUNTIME_MESSAGE_FAMILY,
        room: PLATFORM_PROVISIONING_ROOM
    }),
    [DECLARE_PLUGIN_DEFINITION]: Object.freeze({
        family: RUNTIME_MESSAGE_FAMILY,
        room: PLATFORM_PROVISIONING_ROOM
    }),
    [ACTIVATE_DEFERRED_PLUGIN]: Object.freeze({
        family: RUNTIME_MESSAGE_FAMILY,
        room: PLATFORM_PROVISIONING_ROOM
    }),
    [SESSION_START]: Object.freeze({
        family: RUNTIME_MESSAGE_FAMILY,
        room: PLATFORM_LIFECYCLE_ROOM
    }),
    [SESSION_END]: Object.freeze({
        family: RUNTIME_MESSAGE_FAMILY,
        room: PLATFORM_LIFECYCLE_ROOM
    }),
    [REGISTER_START]: Object.freeze({
        family: RUNTIME_MESSAGE_FAMILY,
        room: PLATFORM_LIFECYCLE_ROOM
    }),
    [REGISTER_COMPLETE]: Object.freeze({
        family: RUNTIME_MESSAGE_FAMILY,
        room: PLATFORM_LIFECYCLE_ROOM
    }),
    [LOAD_ERROR]: Object.freeze({
        family: RUNTIME_MESSAGE_FAMILY,
        room: PLATFORM_LIFECYCLE_ROOM
    }),
    [UPDATE_START]: Object.freeze({
        family: RUNTIME_MESSAGE_FAMILY,
        room: PLATFORM_LIFECYCLE_ROOM
    }),
    [UPDATE_COMPLETE]: Object.freeze({
        family: RUNTIME_MESSAGE_FAMILY,
        room: PLATFORM_LIFECYCLE_ROOM
    }),
    [SET_PLUGIN_ACCEPTING_MESSAGES]: Object.freeze({
        family: LIFECYCLE_POLICY_MESSAGE_FAMILY,
        room: PLATFORM_LIFECYCLE_ROOM
    }),
    [SET_PLUGIN_SUBSCRIPTIONS_ENABLED]: Object.freeze({
        family: LIFECYCLE_POLICY_MESSAGE_FAMILY,
        room: PLATFORM_LIFECYCLE_ROOM
    })
});

export function resolveRuntimeMessageDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(RUNTIME_MESSAGE_DESCRIPTORS, name)
        ? RUNTIME_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createRuntimeJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveRuntimeMessageDescriptor(name) || {};
    return createJobMessage(name, {
        meta: meta,
        family: descriptor.family,
        room: descriptor.room,
        priority: options.priority,
        sessionId: options.sessionId
    });
}
