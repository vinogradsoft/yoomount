import {classifyBusEnvelope, classifyBusMessage} from "./BusMessageClassifier";
import {resolveBusMessageCausality} from "./BusMessageCausality";
import {collectBusCausalityCycles} from "./BusCausalityGraph";
import {createBusCausalitySignatureDescriptor} from "./BusCausalityPolicy";

function cloneValue(value) {
    if (typeof value === "undefined") {
        return undefined;
    }

    if (typeof structuredClone === "function") {
        try {
            return structuredClone(value);
        } catch (error) {
        }
    }

    try {
        return JSON.parse(JSON.stringify(value));
    } catch (error) {
        return value;
    }
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolveObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value)
        ? value
        : null;
}

function resolveRecordPayload(record = null) {
    let object = resolveObject(record);
    if (object == null) {
        return null;
    }

    if (object.raw != null) {
        return object.raw;
    }

    if (object.payload != null) {
        return object.payload;
    }

    return object;
}

function resolveRecordClassification(record = null, payload = null) {
    let object = resolveObject(record);
    let direct = object != null
        ? {
            normalizedName: resolveString(object.normalizedName),
            family: resolveString(object.family),
            room: resolveString(object.room),
            phase: resolveString(object.phase)
        }
        : {};

    if (payload == null) {
        return direct;
    }

    let classified = payload != null && payload.head === "job"
        ? classifyBusEnvelope(payload)
        : classifyBusMessage(payload);
    return {
        normalizedName: direct.normalizedName != null ? direct.normalizedName : classified.normalizedName,
        family: direct.family != null ? direct.family : classified.family,
        room: direct.room != null ? direct.room : classified.room,
        phase: direct.phase
    };
}

function resolveRecordCausality(record = null, payload = null) {
    let object = resolveObject(record);
    if (object != null && resolveObject(object.causality) != null) {
        return cloneValue(object.causality);
    }

    return resolveBusMessageCausality(payload);
}

function createTraceNode(record, index) {
    let payload = resolveRecordPayload(record);
    let classification = resolveRecordClassification(record, payload);
    let causality = resolveRecordCausality(record, payload);

    return {
        index: index,
        phase: classification.phase,
        normalizedName: classification.normalizedName,
        family: classification.family,
        room: classification.room,
        messageId: causality != null ? resolveString(causality.messageId) : null,
        correlationId: causality != null ? resolveString(causality.correlationId) : null,
        causationId: causality != null ? resolveString(causality.causationId) : null,
        source: causality != null ? cloneValue(causality.source) : undefined,
        target: causality != null ? cloneValue(causality.target) : undefined,
        causality: causality,
        parentIndex: null,
        childIndexes: []
    };
}

function createNodeSignatureDescriptor(node) {
    let meta = {};
    if (typeof node.source !== "undefined") {
        meta.source = node.source;
    }
    if (typeof node.target !== "undefined") {
        meta.target = node.target;
    }

    return createBusCausalitySignatureDescriptor({
        name: node.normalizedName,
        family: node.family,
        room: node.room,
        meta: meta
    });
}

function createNodeSignature(node) {
    return JSON.stringify(createNodeSignatureDescriptor(node));
}

function createWarning(code, node, details = {}) {
    return {
        code: code,
        index: node.index,
        normalizedName: node.normalizedName,
        messageId: node.messageId,
        correlationId: node.correlationId,
        causationId: node.causationId,
        ...details
    };
}

function appendNodeWarnings(warnings, node, byMessageId) {
    if (node.causality == null) {
        warnings.push(createWarning("missing-causality", node));
        return;
    }

    if (node.messageId == null) {
        warnings.push(createWarning("missing-message-id", node));
    }

    if (node.causationId != null && node.correlationId == null) {
        warnings.push(createWarning("causation-without-correlation", node));
    }

    if (node.messageId != null && node.causationId === node.messageId) {
        warnings.push(createWarning("self-causation", node));
    }

    if (node.messageId != null) {
        if (byMessageId.has(node.messageId)) {
            warnings.push(createWarning("repeated-message-id", node, {
                firstIndex: byMessageId.get(node.messageId).index
            }));
        } else {
            byMessageId.set(node.messageId, node);
        }
    }
}

function linkCausality(nodes, byMessageId, warnings) {
    for (let i = 0; i < nodes.length; i++) {
        let node = nodes[i];
        if (node.causationId == null || node.causationId === node.messageId) {
            continue;
        }

        let parent = byMessageId.get(node.causationId) || null;
        if (parent == null) {
            warnings.push(createWarning("orphan-causation", node));
            continue;
        }

        node.parentIndex = parent.index;
        parent.childIndexes.push(node.index);
    }
}

function appendCycleWarnings(warnings, nodes) {
    let nodesByIndex = new Map();
    for (let i = 0; i < nodes.length; i++) {
        nodesByIndex.set(nodes[i].index, nodes[i]);
    }

    let cycles = collectBusCausalityCycles(nodes);
    for (let i = 0; i < cycles.length; i++) {
        let cycle = cycles[i];
        let node = nodesByIndex.get(cycle.index) || nodes[0];
        warnings.push(createWarning("causality-cycle", node, cycle));
    }
}

function buildChains(nodes) {
    let chainsByCorrelationId = new Map();
    let uncorrelated = [];

    for (let i = 0; i < nodes.length; i++) {
        let node = nodes[i];
        if (node.correlationId == null) {
            uncorrelated.push(node);
            continue;
        }

        if (!chainsByCorrelationId.has(node.correlationId)) {
            chainsByCorrelationId.set(node.correlationId, {
                correlationId: node.correlationId,
                firstIndex: node.index,
                messageCount: 0,
                rootMessageIds: [],
                orphanMessageIds: [],
                duplicateMessageIds: [],
                signatureCount: 0,
                repeatedSignatures: [],
                edges: [],
                messages: []
            });
        }

        let chain = chainsByCorrelationId.get(node.correlationId);
        chain.messageCount++;
        chain.firstIndex = Math.min(chain.firstIndex, node.index);
        chain.messages.push(node);
    }

    let chains = Array.from(chainsByCorrelationId.values());
    for (let i = 0; i < chains.length; i++) {
        summarizeChain(chains[i]);
    }

    chains.sort((a, b) => a.firstIndex - b.firstIndex);
    return {
        chains: chains,
        uncorrelated: uncorrelated
    };
}

function summarizeChain(chain) {
    let seenIds = new Set();
    let signatures = new Map();
    let chainIds = new Set(chain.messages
        .map((node) => node.messageId)
        .filter((messageId) => messageId != null));

    for (let i = 0; i < chain.messages.length; i++) {
        let node = chain.messages[i];
        appendChainSignature(signatures, node);

        if (node.messageId != null) {
            if (seenIds.has(node.messageId)) {
                chain.duplicateMessageIds.push(node.messageId);
            } else {
                seenIds.add(node.messageId);
            }
        }

        if (node.causationId == null) {
            if (node.messageId != null) {
                chain.rootMessageIds.push(node.messageId);
            }
            continue;
        }

        if (!chainIds.has(node.causationId)) {
            if (node.messageId != null) {
                chain.orphanMessageIds.push(node.messageId);
            }
            continue;
        }

        chain.edges.push({
            fromMessageId: node.causationId,
            toMessageId: node.messageId,
            fromIndex: node.parentIndex,
            toIndex: node.index
        });
    }

    chain.signatureCount = signatures.size;
    chain.repeatedSignatures = Array.from(signatures.values())
        .filter((entry) => entry.count > 1)
        .map((entry) => ({
            signature: entry.signature,
            signatureDescriptor: entry.signatureDescriptor,
            count: entry.count,
            indexes: entry.indexes,
            messageIds: entry.messageIds
        }));
}

function appendChainSignature(signatures, node) {
    let signature = createNodeSignature(node);
    let entry = signatures.get(signature);
    if (entry == null) {
        entry = {
            signature: signature,
            signatureDescriptor: createNodeSignatureDescriptor(node),
            count: 0,
            indexes: [],
            messageIds: []
        };
        signatures.set(signature, entry);
    }

    entry.count++;
    entry.indexes.push(node.index);
    if (node.messageId != null) {
        entry.messageIds.push(node.messageId);
    }
}

function countWarnings(warnings = [], code) {
    return warnings.filter((warning) => warning != null && warning.code === code).length;
}

function createRepeatedSignatureSummary(chains = []) {
    let repeated = [];

    for (let i = 0; i < chains.length; i++) {
        let chain = chains[i];
        let signatures = Array.isArray(chain.repeatedSignatures)
            ? chain.repeatedSignatures
            : [];
        for (let j = 0; j < signatures.length; j++) {
            let signature = signatures[j];
            repeated.push({
                correlationId: chain.correlationId,
                signature: signature.signature,
                signatureDescriptor: signature.signatureDescriptor,
                count: signature.count,
                indexes: signature.indexes,
                messageIds: signature.messageIds
            });
        }
    }

    return repeated.sort((first, second) => {
        if (first.count !== second.count) {
            return second.count - first.count;
        }
        let firstCorrelation = first.correlationId || "";
        let secondCorrelation = second.correlationId || "";
        if (firstCorrelation !== secondCorrelation) {
            return firstCorrelation.localeCompare(secondCorrelation);
        }
        return (first.signature || "").localeCompare(second.signature || "");
    });
}

function appendUnique(target, value) {
    if (value == null || target.indexOf(value) !== -1) {
        return;
    }

    target.push(value);
}

function createWarningGroups(warnings = []) {
    let groups = new Map();

    for (let i = 0; i < warnings.length; i++) {
        let warning = resolveObject(warnings[i]);
        let reason = resolveString(warning != null ? warning.code : null);
        if (reason == null) {
            continue;
        }

        let group = groups.get(reason);
        if (group == null) {
            group = {
                reason: reason,
                count: 0,
                indexes: [],
                normalizedNames: [],
                correlationIds: [],
                messageIds: [],
                causationIds: []
            };
            groups.set(reason, group);
        }

        group.count++;
        if (Number.isInteger(warning.index)) {
            group.indexes.push(warning.index);
        }
        appendUnique(group.normalizedNames, resolveString(warning.normalizedName));
        appendUnique(group.correlationIds, resolveString(warning.correlationId));
        appendUnique(group.messageIds, resolveString(warning.messageId));
        appendUnique(group.causationIds, resolveString(warning.causationId));

        let cycleMessageIds = Array.isArray(warning.cycleMessageIds)
            ? warning.cycleMessageIds
            : [];
        for (let j = 0; j < cycleMessageIds.length; j++) {
            appendUnique(group.messageIds, resolveString(cycleMessageIds[j]));
        }
    }

    return Array.from(groups.values())
        .sort((first, second) => {
            if (first.count !== second.count) {
                return second.count - first.count;
            }
            return first.reason.localeCompare(second.reason);
        });
}

function createTraceSummary({
    totalRecords,
    tracedCount,
    untracedCount,
    chains = [],
    uncorrelated = [],
    warnings = []
} = {}) {
    let repeatedSignatureCount = 0;
    for (let i = 0; i < chains.length; i++) {
        repeatedSignatureCount += Array.isArray(chains[i].repeatedSignatures)
            ? chains[i].repeatedSignatures.length
            : 0;
    }

    return {
        totalRecords: totalRecords,
        traced: tracedCount,
        untraced: untracedCount,
        chainCount: chains.length,
        uncorrelated: uncorrelated.length,
        warnings: warnings.length,
        cycleCount: countWarnings(warnings, "causality-cycle"),
        orphanCount: countWarnings(warnings, "orphan-causation"),
        duplicateMessageIdCount: countWarnings(warnings, "repeated-message-id"),
        repeatedSignatureCount: repeatedSignatureCount,
        repeatedSignatures: createRepeatedSignatureSummary(chains),
        warningGroups: createWarningGroups(warnings)
    };
}

export function createBusTraceDiagnostics(records = []) {
    let items = Array.isArray(records) ? records : [];
    let nodes = [];
    let warnings = [];
    let byMessageId = new Map();

    for (let i = 0; i < items.length; i++) {
        let node = createTraceNode(items[i], i);
        nodes.push(node);
        appendNodeWarnings(warnings, node, byMessageId);
    }

    linkCausality(nodes, byMessageId, warnings);
    appendCycleWarnings(warnings, nodes);

    let grouped = buildChains(nodes);
    let tracedCount = nodes.filter((node) => node.causality != null).length;
    let untracedCount = nodes.filter((node) => node.causality == null).length;
    return {
        totalRecords: items.length,
        tracedCount: tracedCount,
        untracedCount: untracedCount,
        summary: createTraceSummary({
            totalRecords: items.length,
            tracedCount: tracedCount,
            untracedCount: untracedCount,
            chains: grouped.chains,
            uncorrelated: grouped.uncorrelated,
            warnings: warnings
        }),
        messages: nodes,
        chains: grouped.chains,
        uncorrelated: grouped.uncorrelated,
        warnings: warnings
    };
}

export function getBusTraceChain(records = [], correlationId = null) {
    let normalizedCorrelationId = resolveString(correlationId);
    if (normalizedCorrelationId == null) {
        return null;
    }

    let diagnostics = createBusTraceDiagnostics(records);
    return diagnostics.chains.find((chain) => chain.correlationId === normalizedCorrelationId) || null;
}
