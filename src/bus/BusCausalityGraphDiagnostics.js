import {createBusMessageDescriptor} from "./BusMessageDescriptor";
import {resolveBusMessageCausality} from "./BusMessageCausality";
import {collectBusCausalityCycles} from "./BusCausalityGraph";

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function normalizeObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value)
        ? value
        : null;
}

function cloneStable(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneStable(item));
    }

    let object = normalizeObject(value);
    if (object == null) {
        return value;
    }

    let result = {};
    let keys = Object.getOwnPropertyNames(object).sort();
    for (let i = 0; i < keys.length; i++) {
        result[keys[i]] = cloneStable(object[keys[i]]);
    }
    return result;
}

function normalizeDiagnosticCount(value) {
    return Number.isInteger(value) && value > 0 ? value : 0;
}

function createCausalityGraphWarning(code, node = null, details = {}) {
    return {
        code: code,
        index: node != null ? node.index : null,
        messageId: node != null ? node.messageId : null,
        causationId: node != null ? node.causationId : null,
        ...details
    };
}

function countCausalityGraphWarnings(warnings = [], code) {
    return warnings.filter((warning) => warning != null && warning.code === code).length;
}

export function createBusCausalityGraphNode(message = null, index = null) {
    let descriptor = createBusMessageDescriptor(message);
    let causality = resolveBusMessageCausality(message) || {};

    return {
        index: Number.isInteger(index) ? index : null,
        messageId: resolveString(causality.messageId),
        causationId: resolveString(causality.causationId),
        name: resolveString(descriptor.name),
        family: resolveString(descriptor.family),
        room: resolveString(descriptor.room),
        source: cloneStable(causality.source),
        target: cloneStable(causality.target)
    };
}

export function createBusCausalityGraphDiagnostics(
    messages = [],
    {
        messageLimit = null,
        droppedMessageCount = 0
    } = {}
) {
    let nodes = Array.isArray(messages) ? messages : [];
    let byMessageId = new Map();
    let rootMessageIds = [];
    let orphanMessageIds = [];
    let duplicateMessageIds = [];
    let edges = [];
    let warnings = [];

    for (let i = 0; i < nodes.length; i++) {
        let node = nodes[i];
        if (node == null || typeof node !== "object") {
            continue;
        }

        if (node.messageId == null) {
            warnings.push(createCausalityGraphWarning("missing-message-id", node));
            continue;
        }

        if (byMessageId.has(node.messageId)) {
            duplicateMessageIds.push(node.messageId);
            warnings.push(createCausalityGraphWarning("repeated-message-id", node, {
                firstIndex: byMessageId.get(node.messageId).index
            }));
            continue;
        }

        byMessageId.set(node.messageId, node);
    }

    for (let i = 0; i < nodes.length; i++) {
        let node = nodes[i];
        if (node == null || typeof node !== "object" || node.messageId == null) {
            continue;
        }

        if (node.causationId == null) {
            rootMessageIds.push(node.messageId);
            continue;
        }

        if (node.causationId === node.messageId) {
            warnings.push(createCausalityGraphWarning("self-causation", node));
            continue;
        }

        let parent = byMessageId.get(node.causationId) || null;
        if (parent == null) {
            orphanMessageIds.push(node.messageId);
            warnings.push(createCausalityGraphWarning("orphan-causation", node));
            continue;
        }

        edges.push({
            fromMessageId: node.causationId,
            toMessageId: node.messageId,
            fromIndex: parent.index,
            toIndex: node.index
        });
    }

    let cycles = collectBusCausalityCycles(nodes);
    for (let i = 0; i < cycles.length; i++) {
        let cycle = cycles[i];
        warnings.push(createCausalityGraphWarning("causality-cycle", {
            index: cycle.index,
            messageId: cycle.messageId,
            causationId: null
        }, cycle));
    }

    droppedMessageCount = normalizeDiagnosticCount(droppedMessageCount);
    return {
        trackedMessageCount: nodes.length,
        messageLimit: messageLimit,
        droppedMessageCount: droppedMessageCount,
        truncated: droppedMessageCount > 0,
        rootMessageIds: rootMessageIds,
        orphanMessageIds: orphanMessageIds,
        duplicateMessageIds: duplicateMessageIds,
        edges: edges,
        cycleCount: cycles.length,
        warningCount: warnings.length,
        missingMessageIdCount: countCausalityGraphWarnings(warnings, "missing-message-id"),
        selfCausationCount: countCausalityGraphWarnings(warnings, "self-causation"),
        orphanCausationCount: countCausalityGraphWarnings(warnings, "orphan-causation"),
        duplicateMessageIdCount: countCausalityGraphWarnings(warnings, "repeated-message-id"),
        warnings: warnings
    };
}

export function createBusCausalityGraphPreview(messages = [], message = null, {
    nextIndex = null,
    messageLimit = null
} = {}) {
    let source = Array.isArray(messages) ? messages : [];
    let candidateIndex = Number.isInteger(nextIndex) ? nextIndex : source.length;
    let candidate = createBusCausalityGraphNode(message, candidateIndex);
    let withCandidate = source.concat([candidate]);
    let wouldExceedMessageLimit = messageLimit != null && withCandidate.length > messageLimit;
    let trackedAfterNext = wouldExceedMessageLimit
        ? withCandidate.slice(withCandidate.length - messageLimit)
        : withCandidate;
    let diagnostics = createBusCausalityGraphDiagnostics(trackedAfterNext, {
        messageLimit: messageLimit
    });
    let messageId = candidate.messageId;
    let candidateWarnings = diagnostics.warnings.filter((warning) => {
        if (warning == null) {
            return false;
        }
        if (warning.code === "causality-cycle") {
            let cycleIndexes = Array.isArray(warning.cycleIndexes) ? warning.cycleIndexes : [];
            let cycleMessageIds = Array.isArray(warning.cycleMessageIds) ? warning.cycleMessageIds : [];
            return cycleIndexes.indexOf(candidate.index) !== -1
                || (messageId != null && cycleMessageIds.indexOf(messageId) !== -1);
        }
        return warning.index === candidate.index;
    });

    return {
        trackedMessageCount: source.length,
        nextTrackedMessageCount: trackedAfterNext.length,
        messageLimit: messageLimit,
        messageId: messageId,
        causationId: candidate.causationId,
        wouldTrack: true,
        wouldExceedMessageLimit: wouldExceedMessageLimit,
        wouldRepeatMessageId: messageId != null && source.some((node) => node.messageId === messageId),
        wouldSelfCause: messageId != null && candidate.causationId === messageId,
        wouldCreateOrphan: candidateWarnings.some((warning) => warning.code === "orphan-causation"),
        wouldCreateCycle: candidateWarnings.some((warning) => warning.code === "causality-cycle"),
        warningCount: candidateWarnings.length,
        warnings: candidateWarnings
    };
}
