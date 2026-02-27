export default class RuntimeConfig {

    constructor({
        jsonObject = {},
        eventQueue = null,
        splashScreen = null
    } = {}) {
        this.jsonObject = this.resolveJsonObject(jsonObject);
        this.eventQueue = this.resolveNullableString(eventQueue);
        this.splashScreen = this.resolveNullableString(splashScreen);
    }

    getJsonObject() {
        return this.jsonObject;
    }

    getEventQueue() {
        return this.eventQueue;
    }

    getSplashScreen() {
        return this.splashScreen;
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
