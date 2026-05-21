import {
    SET_PLUGIN_ACCEPTING_MESSAGES,
    SET_PLUGIN_SUBSCRIPTIONS_ENABLED
} from "./PluginRuntimeMessageNames";
import {
    ACTIVATE_DEFERRED_PLUGIN,
    DECLARE_PLUGIN_DEFINITION
} from "./DeferredPluginMessageNames";
import {isPlatformUiMessageName, isPluginPlacementMessageName} from "./PlatformUiMessageNames";
import {
    createBusMessageDescriptor,
    resolveBusMessageName
} from "./BusMessageDescriptor";

const PROVISIONING_NAMES = new Set([
    'SESSION_INIT',
    'SESSION_FINAL',
    'REGISTER_PLUGIN',
    'UPDATE_PLUGIN',
    DECLARE_PLUGIN_DEFINITION,
    ACTIVATE_DEFERRED_PLUGIN
]);

const SESSION_LOADER_NAMES = new Set([
    'SESSION_START',
    'SESSION_END',
    'REGISTER_START',
    'REGISTER_COMPLETE',
    'LOAD_ERROR',
    'UPDATE_START',
    'UPDATE_COMPLETE'
]);

const LIFECYCLE_POLICY_NAMES = new Set([
    SET_PLUGIN_ACCEPTING_MESSAGES,
    SET_PLUGIN_SUBSCRIPTIONS_ENABLED
]);

function normalizeEnvelopeHead(envelope) {
    if (envelope != null && typeof envelope.head === 'string') {
        return envelope.head;
    }
    return null;
}

function normalizeEnvelopeName(envelope) {
    let name = resolveBusMessageName(envelope);
    if (name != null) {
        return name;
    }

    let head = normalizeEnvelopeHead(envelope);
    if (head != null) {
        return head;
    }

    return null;
}

function resolveClassificationFamily(name, channel, explicitFamily = null) {
    if (channel === "transport") {
        return "transport-debug";
    }

    if (explicitFamily != null) {
        return explicitFamily;
    }

    if (PROVISIONING_NAMES.has(name) || SESSION_LOADER_NAMES.has(name)) {
        return "runtime";
    }

    if (LIFECYCLE_POLICY_NAMES.has(name)) {
        return "lifecycle-policy";
    }

    if (isPlatformUiMessageName(name)) {
        return "platform-ui";
    }

    return "domain";
}

function resolveSemanticKind(descriptor = null) {
    let semantic = descriptor != null && typeof descriptor.semantic === "string"
        ? descriptor.semantic
        : null;
    let transient = descriptor != null && descriptor.transient === true;

    if (transient || semantic === "transient") {
        return "transient";
    }

    return "semantic";
}

function createClassification(name, head, source, descriptor = null) {
    let channel = head === 'remote' || name === 'remote' ? 'transport' : 'bus';
    let explicitFamily = descriptor != null && typeof descriptor === "object" && typeof descriptor.family === "string"
        ? descriptor.family
        : null;
    let room = descriptor != null && typeof descriptor === "object" && typeof descriptor.room === "string"
        ? descriptor.room
        : null;
    let semanticKind = resolveSemanticKind(descriptor);
    let classification = {
        source: source,
        head: head,
        normalizedName: name,
        channel: channel,
        family: resolveClassificationFamily(name, channel, explicitFamily),
        room: room,
        semanticKind: semanticKind,
        transient: semanticKind === "transient",
        classCode: 'G',
        className: 'domain',
        frameworkOwned: false
    };

    if (channel === 'transport') {
        classification.classCode = 'H';
        classification.className = 'transport';
        classification.frameworkOwned = true;
        return classification;
    }

    if (PROVISIONING_NAMES.has(name)) {
        classification.classCode = 'A';
        classification.className = 'provisioning';
        classification.frameworkOwned = true;
        return classification;
    }

    if (SESSION_LOADER_NAMES.has(name)) {
        classification.classCode = 'B';
        classification.className = 'session-loader';
        classification.frameworkOwned = true;
        return classification;
    }

    if (LIFECYCLE_POLICY_NAMES.has(name)) {
        classification.classCode = 'C';
        classification.className = 'lifecycle-policy';
        classification.frameworkOwned = true;
        return classification;
    }

    if (isPlatformUiMessageName(name)) {
        classification.classCode = 'F';
        classification.className = 'platform-ui';
        classification.frameworkOwned = true;
        return classification;
    }

    return classification;
}

export function classifyBusEnvelope(envelope) {
    let head = normalizeEnvelopeHead(envelope);
    let name = normalizeEnvelopeName(envelope);
    return createClassification(name, head, 'envelope', createBusMessageDescriptor(envelope));
}

export function classifyBusMessage(message) {
    let name = resolveBusMessageName(message);
    let head = name === 'remote' ? 'remote' : 'job';
    return createClassification(name, head, 'message', createBusMessageDescriptor(message));
}

export function isPlatformUiPlacementMessage(name) {
    return isPluginPlacementMessageName(name);
}
