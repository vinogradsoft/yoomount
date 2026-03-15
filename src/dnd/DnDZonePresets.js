import DnDZone from "./DnDZone";

function resolvePayload(session = null) {
    return session != null && typeof session === "object"
        ? session.payload || null
        : null;
}

function resolvePayloadData(payload = null) {
    return payload != null && payload.data != null && typeof payload.data === "object"
        ? payload.data
        : {};
}

function createUnsupportedTypeResult() {
    return {
        accepted: false,
        reason: "unsupported-type"
    };
}

function createInvalidPlacementResult() {
    return {
        accepted: false,
        reason: "invalid-placement"
    };
}

export function createPayloadTypeZone({
    id = null,
    role = null,
    groupId = null,
    selector = null,
    element = null,
    feedbackLabel = null,
    payloadType = null,
    acceptPayload = null,
    dropPayload = null
} = {}) {
    return new DnDZone({
        id,
        role,
        groupId,
        selector,
        element,
        feedbackLabel,
        accept(context = {}) {
            let payload = resolvePayload(context.session);
            if (payload == null || payload.type !== payloadType) {
                return createUnsupportedTypeResult();
            }

            if (typeof acceptPayload !== "function") {
                return createUnsupportedTypeResult();
            }

            return acceptPayload(Object.assign({}, context, {
                payload,
                payloadData: resolvePayloadData(payload)
            }));
        },
        drop(context = {}) {
            let payload = resolvePayload(context.session);
            if (payload == null || payload.type !== payloadType) {
                return createUnsupportedTypeResult();
            }

            if (typeof dropPayload !== "function") {
                return createUnsupportedTypeResult();
            }

            return dropPayload(Object.assign({}, context, {
                payload,
                payloadData: resolvePayloadData(payload)
            }));
        }
    });
}

export function createResolvedPlacementZone({
    id = null,
    role = null,
    groupId = null,
    selector = null,
    element = null,
    feedbackLabel = null,
    payloadType = null,
    resolvePlacement = null,
    acceptResolved = null,
    dropResolved = null
} = {}) {
    return new DnDZone({
        id,
        role,
        groupId,
        selector,
        element,
        feedbackLabel,
        accept(context = {}) {
            let payload = resolvePayload(context.session);
            if (payload == null || payload.type !== payloadType) {
                return createUnsupportedTypeResult();
            }

            if (typeof resolvePlacement !== "function" || typeof acceptResolved !== "function") {
                return createInvalidPlacementResult();
            }

            let placement = resolvePlacement(Object.assign({}, context, {
                payload,
                payloadData: resolvePayloadData(payload)
            }));
            if (placement == null || typeof placement !== "object") {
                return createInvalidPlacementResult();
            }

            return acceptResolved(Object.assign({}, context, {
                payload,
                payloadData: resolvePayloadData(payload),
                placement
            }));
        },
        drop(context = {}) {
            let payload = resolvePayload(context.session);
            if (payload == null || payload.type !== payloadType) {
                return createUnsupportedTypeResult();
            }

            if (typeof resolvePlacement !== "function" || typeof dropResolved !== "function") {
                return createInvalidPlacementResult();
            }

            let placement = resolvePlacement(Object.assign({}, context, {
                payload,
                payloadData: resolvePayloadData(payload)
            }));
            if (placement == null || typeof placement !== "object") {
                return createInvalidPlacementResult();
            }

            return dropResolved(Object.assign({}, context, {
                payload,
                payloadData: resolvePayloadData(payload),
                placement
            }));
        }
    });
}

export function createFixedPlacementZone({
    placement = null,
    ...config
} = {}) {
    return createResolvedPlacementZone(Object.assign({}, config, {
        resolvePlacement(context = {}) {
            return typeof placement === "function"
                ? placement(context)
                : placement;
        }
    }));
}
