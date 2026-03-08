export default class RuntimeConfig {

    constructor({
        jsonObject = {},
        eventQueue = null
    } = {}) {
        this.jsonObject = this.resolveJsonObject(jsonObject);
        this.eventQueue = this.resolveNullableString(eventQueue);
    }

    getJsonObject() {
        return this.jsonObject;
    }

    getEventQueue() {
        return this.eventQueue;
    }

    resolveJsonObject(jsonObject) {
        if (jsonObject && typeof jsonObject === 'object') {
            return jsonObject;
        }
        return {};
    }

    resolveNullableString(value) {
        if (typeof value === 'string' && value.length > 0) {
            return value;
        }
        return null;
    }
}
