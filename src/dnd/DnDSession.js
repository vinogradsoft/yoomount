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

export default class DnDSession {

    constructor({
                    id,
                    sourceId,
                    payload,
                    allowedEffects,
                    meta = null,
                    state,
                    activeTargetId = null,
                    activeDecision = null,
                    startedAt = Date.now()
                } = {}) {
        this.id = id;
        this.sourceId = sourceId;
        this.payload = cloneValue(payload);
        this.allowedEffects = Array.isArray(allowedEffects) ? allowedEffects.slice() : [];
        this.meta = meta != null && typeof meta === "object" ? cloneValue(meta) : null;
        this.state = state;
        this.activeTargetId = activeTargetId;
        this.activeDecision = cloneValue(activeDecision);
        this.startedAt = startedAt;
    }

    toJSON() {
        return {
            id: this.id,
            sourceId: this.sourceId,
            payload: cloneValue(this.payload),
            allowedEffects: this.allowedEffects.slice(),
            meta: this.meta != null && typeof this.meta === "object" ? cloneValue(this.meta) : null,
            state: this.state,
            activeTargetId: this.activeTargetId,
            activeDecision: cloneValue(this.activeDecision),
            startedAt: this.startedAt
        };
    }

    clone() {
        return new DnDSession(this.toJSON());
    }

}
