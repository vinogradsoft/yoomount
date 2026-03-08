import {
    SET_PLUGIN_ACCEPTING_MESSAGES,
    SET_PLUGIN_SUBSCRIPTIONS_ENABLED
} from "./PluginRuntimeMessageNames";

const PROVISIONING_NAMES = new Set([
    'SESSION_INIT',
    'SESSION_FINAL',
    'REGISTER_PLUGIN',
    'UPDATE_PLUGIN'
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

const PLATFORM_UI_NAMES = new Set([
    'CREATE_MENU_ITEMS',
    'UPDATE_MENU_ITEMS',
    'REMOVE_MENU_ITEMS'
]);

const TOGGLE_PLUGIN_PATTERN = /^TOGGLE_PLUGIN_IN_/;

function normalizeEnvelopeHead(envelope) {
    if (envelope != null && typeof envelope.head === 'string') {
        return envelope.head;
    }
    return null;
}

function normalizeEnvelopeName(envelope) {
    if (envelope != null && envelope.body != null && typeof envelope.body.name === 'string') {
        return envelope.body.name;
    }

    let head = normalizeEnvelopeHead(envelope);
    if (head != null) {
        return head;
    }

    return null;
}

function normalizeMessageName(message) {
    if (message != null && typeof message.name === 'string') {
        return message.name;
    }
    return null;
}

function createClassification(name, head, source) {
    let channel = head === 'remote' || name === 'remote' ? 'transport' : 'bus';
    let classification = {
        source: source,
        head: head,
        normalizedName: name,
        channel: channel,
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

    if (PLATFORM_UI_NAMES.has(name) || TOGGLE_PLUGIN_PATTERN.test(name)) {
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
    return createClassification(name, head, 'envelope');
}

export function classifyBusMessage(message) {
    let name = normalizeMessageName(message);
    let head = name === 'remote' ? 'remote' : 'job';
    return createClassification(name, head, 'message');
}

export function isPlatformUiToggle(name) {
    return typeof name === 'string' && TOGGLE_PLUGIN_PATTERN.test(name);
}
