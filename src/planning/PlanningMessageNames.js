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

export const PLANNING_MESSAGE_DESCRIPTORS = Object.freeze({
    [PLANNING_BUILD_REQUEST]: Object.freeze({
        family: PLANNING_REQUEST_FAMILY,
        room: PLANNING_MESSAGE_ROOM
    }),
    [PLANNING_VALIDATE_PLAN]: Object.freeze({
        family: PLANNING_REQUEST_FAMILY,
        room: PLANNING_MESSAGE_ROOM
    }),
    [PLANNING_EXECUTE_PLAN]: Object.freeze({
        family: PLANNING_REQUEST_FAMILY,
        room: PLANNING_MESSAGE_ROOM
    }),
    [PLANNING_RUN_LOCAL]: Object.freeze({
        family: PLANNING_REQUEST_FAMILY,
        room: PLANNING_MESSAGE_ROOM
    }),
    [PLANNING_RUN_REMOTE]: Object.freeze({
        family: PLANNING_REQUEST_FAMILY,
        room: PLANNING_MESSAGE_ROOM
    }),
    [PLANNING_REQUEST_BUILT]: Object.freeze({
        family: PLANNING_FACT_FAMILY,
        room: PLANNING_MESSAGE_ROOM
    }),
    [PLANNING_PLAN_VALIDATED]: Object.freeze({
        family: PLANNING_FACT_FAMILY,
        room: PLANNING_MESSAGE_ROOM
    }),
    [PLANNING_PLAN_EXECUTED]: Object.freeze({
        family: PLANNING_FACT_FAMILY,
        room: PLANNING_MESSAGE_ROOM
    }),
    [PLANNING_LOCAL_COMPLETE]: Object.freeze({
        family: PLANNING_FACT_FAMILY,
        room: PLANNING_MESSAGE_ROOM
    }),
    [PLANNING_REMOTE_COMPLETE]: Object.freeze({
        family: PLANNING_FACT_FAMILY,
        room: PLANNING_MESSAGE_ROOM
    }),
    [PLANNING_ERROR]: Object.freeze({
        family: PLANNING_FACT_FAMILY,
        room: PLANNING_MESSAGE_ROOM
    })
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
    return createJobMessage(name, {
        meta: meta,
        family: descriptor.family,
        room: descriptor.room,
        priority: options.priority,
        sessionId: options.sessionId
    });
}
