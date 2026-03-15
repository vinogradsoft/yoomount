function resolvePointerCoordinate(data = null, axis = "horizontal") {
    let event = data != null && typeof data === "object" ? data.domEvent || null : null;
    if (event == null) {
        return NaN;
    }

    let value = axis === "vertical" ? Number(event.clientY) : Number(event.clientX);
    return Number.isFinite(value) ? value : NaN;
}

function resolveCandidateRect(candidate = null) {
    if (candidate == null || typeof candidate !== "object") {
        return null;
    }

    if (candidate.rect != null && typeof candidate.rect === "object") {
        return candidate.rect;
    }

    let element = candidate.element;
    if (element instanceof Element && typeof element.getBoundingClientRect === "function") {
        return element.getBoundingClientRect();
    }

    return null;
}

export default class LinearPlacementResolver {

    constructor({
                    axis = "horizontal",
                    threshold = 0.5,
                    forwardThreshold = null,
                    backwardThreshold = null,
                    directionEpsilon = 2
                } = {}) {
        this.axis = axis === "vertical" ? "vertical" : "horizontal";
        this.threshold = Number.isFinite(threshold) ? threshold : 0.5;
        this.forwardThreshold = Number.isFinite(forwardThreshold) ? forwardThreshold : this.threshold;
        this.backwardThreshold = Number.isFinite(backwardThreshold) ? backwardThreshold : this.threshold;
        this.directionEpsilon = Number.isFinite(directionEpsilon) ? directionEpsilon : 2;
        this.sessionState = new Map();
    }

    clear(session = null) {
        if (session == null || typeof session.id !== "string") {
            return;
        }
        this.sessionState.delete(session.id);
    }

    resolveDirection(session = null, pointerCoordinate = NaN) {
        if (session == null || typeof session.id !== "string" || !Number.isFinite(pointerCoordinate)) {
            return 0;
        }

        let state = this.sessionState.get(session.id);
        if (state == null || !Number.isFinite(state.pointerCoordinate)) {
            return 0;
        }

        let delta = pointerCoordinate - state.pointerCoordinate;
        if (Math.abs(delta) < this.directionEpsilon) {
            return 0;
        }

        return delta > 0 ? 1 : -1;
    }

    remember(session = null, {pointerCoordinate = NaN, placement = null} = {}) {
        if (session == null || typeof session.id !== "string") {
            return;
        }

        this.sessionState.set(session.id, {
            pointerCoordinate: Number.isFinite(pointerCoordinate) ? pointerCoordinate : null,
            placement: placement != null ? Object.assign({}, placement) : null
        });
    }

    resolve(session = null, {
        data = null,
        candidates = [],
        createBeforePlacement = null,
        createEndPlacement = null
    } = {}) {
        if (!Array.isArray(candidates) || candidates.length < 1) {
            return null;
        }

        let pointerCoordinate = resolvePointerCoordinate(data, this.axis);
        if (!Number.isFinite(pointerCoordinate)) {
            let endPlacement = typeof createEndPlacement === "function"
                ? createEndPlacement()
                : null;
            this.remember(session, {
                pointerCoordinate: pointerCoordinate,
                placement: endPlacement
            });
            return endPlacement;
        }

        let direction = this.resolveDirection(session, pointerCoordinate);
        let threshold = this.threshold;
        if (direction > 0) {
            threshold = this.forwardThreshold;
        } else if (direction < 0) {
            threshold = this.backwardThreshold;
        }

        for (let i = 0; i < candidates.length; i++) {
            let candidate = candidates[i];
            let rect = resolveCandidateRect(candidate);
            if (rect == null) {
                continue;
            }

            let start = this.axis === "vertical" ? rect.top : rect.left;
            let size = this.axis === "vertical" ? rect.height : rect.width;
            let split = start + (size * threshold);
            if (pointerCoordinate < split) {
                let beforePlacement = typeof createBeforePlacement === "function"
                    ? createBeforePlacement(candidate)
                    : null;
                this.remember(session, {
                    pointerCoordinate: pointerCoordinate,
                    placement: beforePlacement
                });
                return beforePlacement;
            }
        }

        let endPlacement = typeof createEndPlacement === "function"
            ? createEndPlacement()
            : null;
        this.remember(session, {
            pointerCoordinate: pointerCoordinate,
            placement: endPlacement
        });
        return endPlacement;
    }

}
