import {createJobMessage} from "../bus/BusJobMessage";

export const PLANNING_BUILD_REQUEST = 'PLANNING_BUILD_REQUEST';
export const PLANNING_REQUEST_BUILT = 'PLANNING_REQUEST_BUILT';
export const PLANNING_VALIDATE_PLAN = 'PLANNING_VALIDATE_PLAN';
export const PLANNING_PLAN_VALIDATED = 'PLANNING_PLAN_VALIDATED';
export const PLANNING_EXECUTE_PLAN = 'PLANNING_EXECUTE_PLAN';
export const PLANNING_PLAN_EXECUTED = 'PLANNING_PLAN_EXECUTED';
export const PLANNING_RUN_LOCAL = 'PLANNING_RUN_LOCAL';
export const PLANNING_LOCAL_COMPLETE = 'PLANNING_LOCAL_COMPLETE';
export const PLANNING_RUN_REMOTE = 'PLANNING_RUN_REMOTE';
export const PLANNING_REMOTE_COMPLETE = 'PLANNING_REMOTE_COMPLETE';
export const PLANNING_ERROR = 'PLANNING_ERROR';

export const PLANNING_MESSAGE_ROOM = "automation.planning";
export const PLANNING_REQUEST_FAMILY = "request";
export const PLANNING_FACT_FAMILY = "fact";
export const PLANNING_MESSAGE_SEMANTIC = "semantic";

export const PLANNING_REQUEST_MESSAGE_NAMES = Object.freeze([
    PLANNING_BUILD_REQUEST,
    PLANNING_VALIDATE_PLAN,
    PLANNING_EXECUTE_PLAN,
    PLANNING_RUN_LOCAL,
    PLANNING_RUN_REMOTE
]);

export const PLANNING_FACT_MESSAGE_NAMES = Object.freeze([
    PLANNING_REQUEST_BUILT,
    PLANNING_PLAN_VALIDATED,
    PLANNING_PLAN_EXECUTED,
    PLANNING_LOCAL_COMPLETE,
    PLANNING_REMOTE_COMPLETE,
    PLANNING_ERROR
]);

function createPlanningMessageDescriptor(family, {
    recordable = false,
    replayable = false
} = {}) {
    let descriptor = {
        family: family,
        room: PLANNING_MESSAGE_ROOM,
        semantic: PLANNING_MESSAGE_SEMANTIC,
        transient: false
    };

    if (recordable === true) {
        descriptor.recordable = true;
    }
    if (replayable === true) {
        descriptor.replayable = true;
    }

    return Object.freeze(descriptor);
}

function createPlanningRequestDescriptor() {
    return createPlanningMessageDescriptor(PLANNING_REQUEST_FAMILY, {
        recordable: true,
        replayable: true
    });
}

function createPlanningFactDescriptor() {
    return createPlanningMessageDescriptor(PLANNING_FACT_FAMILY);
}

export const PLANNING_MESSAGE_DESCRIPTORS = Object.freeze({
    [PLANNING_BUILD_REQUEST]: createPlanningRequestDescriptor(),
    [PLANNING_VALIDATE_PLAN]: createPlanningRequestDescriptor(),
    [PLANNING_EXECUTE_PLAN]: createPlanningRequestDescriptor(),
    [PLANNING_RUN_LOCAL]: createPlanningRequestDescriptor(),
    [PLANNING_RUN_REMOTE]: createPlanningRequestDescriptor(),
    [PLANNING_REQUEST_BUILT]: createPlanningFactDescriptor(),
    [PLANNING_PLAN_VALIDATED]: createPlanningFactDescriptor(),
    [PLANNING_PLAN_EXECUTED]: createPlanningFactDescriptor(),
    [PLANNING_LOCAL_COMPLETE]: createPlanningFactDescriptor(),
    [PLANNING_REMOTE_COMPLETE]: createPlanningFactDescriptor(),
    [PLANNING_ERROR]: createPlanningFactDescriptor()
});

export const PLANNING_MESSAGE_NAMES = Object.freeze({
    BUILD_REQUEST: PLANNING_BUILD_REQUEST,
    REQUEST_BUILT: PLANNING_REQUEST_BUILT,
    VALIDATE_PLAN: PLANNING_VALIDATE_PLAN,
    PLAN_VALIDATED: PLANNING_PLAN_VALIDATED,
    EXECUTE_PLAN: PLANNING_EXECUTE_PLAN,
    PLAN_EXECUTED: PLANNING_PLAN_EXECUTED,
    RUN_LOCAL: PLANNING_RUN_LOCAL,
    LOCAL_COMPLETE: PLANNING_LOCAL_COMPLETE,
    RUN_REMOTE: PLANNING_RUN_REMOTE,
    REMOTE_COMPLETE: PLANNING_REMOTE_COMPLETE,
    ERROR: PLANNING_ERROR
});

export function resolvePlanningMessageDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(PLANNING_MESSAGE_DESCRIPTORS, name)
        ? PLANNING_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createPlanningJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolvePlanningMessageDescriptor(name) || {};
    let semantic = typeof options.semantic === "string"
        ? options.semantic
        : descriptor.semantic;
    let transient = typeof options.transient === "boolean"
        ? options.transient
        : descriptor.transient;
    return createJobMessage(name, {
        meta: meta,
        family: descriptor.family,
        room: descriptor.room,
        semantic: semantic,
        transient: transient,
        priority: options.priority,
        sessionId: options.sessionId
    });
}
