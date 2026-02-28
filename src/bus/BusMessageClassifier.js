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
    'CHECK_BEHAVIOR_ACCEPT',
    'CHECK_BEHAVIOR_SUBSCRIBE',
    'DO_CHECK_ACCEPT_MESSAGES_START',
    'DO_CHECK_ACCEPT_MESSAGES_STOP',
    'START_SUBSCRIBE_MESSAGE',
    'STOP_SUBSCRIBE_MESSAGE',
    'DO_CHECK_SUBSCRIBE_MESSAGES_START',
    'DO_CHECK_SUBSCRIBE_MESSAGES_STOP'
]);

const ROOM_COMMAND_NAMES = new Set([
    'REGISTER_ROOM',
    'UNREGISTER_ROOM'
]);

const ROOM_STATUS_NAMES = new Set([
    'REGISTER_ROOM_START',
    'REGISTER_ROOM_COMPLETE',
    'REGISTER_ROOM_ERROR',
    'UNREGISTER_ROOM_START',
    'UNREGISTER_ROOM_COMPLETE',
    'UNREGISTER_ROOM_ERROR'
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

    if (ROOM_COMMAND_NAMES.has(name)) {
        classification.classCode = 'D';
        classification.className = 'room-command';
        classification.frameworkOwned = true;
        return classification;
    }

    if (ROOM_STATUS_NAMES.has(name)) {
        classification.classCode = 'E';
        classification.className = 'room-status';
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
