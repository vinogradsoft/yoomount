function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function normalizeNode(node = null) {
    if (node == null || typeof node !== "object") {
        return null;
    }

    let messageId = resolveString(node.messageId);
    if (messageId == null) {
        return null;
    }

    return {
        node: node,
        index: Number.isInteger(node.index) ? node.index : null,
        messageId: messageId,
        causationId: resolveString(node.causationId)
    };
}

function createCycleKey(cycle) {
    return cycle
        .map((item) => item.messageId)
        .slice()
        .sort()
        .join("\u0000");
}

function describeCycle(cycle) {
    let sorted = cycle
        .map((item) => item)
        .sort((left, right) => {
            if (left.index == null && right.index == null) {
                return 0;
            }
            if (left.index == null) {
                return 1;
            }
            if (right.index == null) {
                return -1;
            }
            return left.index - right.index;
        });
    let anchor = sorted[0] || cycle[0];

    return {
        index: anchor != null ? anchor.index : null,
        messageId: anchor != null ? anchor.messageId : null,
        cycleMessageIds: cycle.map((item) => item.messageId),
        cycleIndexes: cycle.map((item) => item.index)
    };
}

export function collectBusCausalityCycles(nodes = []) {
    let source = Array.isArray(nodes) ? nodes : [];
    let normalized = [];
    let byMessageId = new Map();

    for (let i = 0; i < source.length; i++) {
        let node = normalizeNode(source[i]);
        if (node == null) {
            continue;
        }
        normalized.push(node);
        if (!byMessageId.has(node.messageId)) {
            byMessageId.set(node.messageId, node);
        }
    }

    let cycles = [];
    let emitted = new Set();

    for (let i = 0; i < normalized.length; i++) {
        let current = normalized[i];
        let path = [];
        let seen = new Map();

        while (current != null) {
            if (current.causationId == null || current.causationId === current.messageId) {
                break;
            }

            seen.set(current.messageId, path.length);
            path.push(current);

            let next = byMessageId.get(current.causationId) || null;
            if (next == null) {
                break;
            }

            if (seen.has(next.messageId)) {
                let cycle = path.slice(seen.get(next.messageId));
                let key = createCycleKey(cycle);
                if (!emitted.has(key)) {
                    emitted.add(key);
                    cycles.push(describeCycle(cycle));
                }
                break;
            }

            current = next;
        }
    }

    return cycles;
}
