import $ from "../utils/DOMUtils.js";
import ConfigProvider from "./ConfigProvider";
import RuntimeConfig from "./RuntimeConfig";

export default class JsonUrlConfigProvider extends ConfigProvider {

    constructor({
        url = null,
        eventQueue = null,
        splashScreen = null,
        loader = null
    } = {}) {
        super();
        this.url = url;
        this.eventQueue = eventQueue;
        this.splashScreen = splashScreen;
        this.loader = typeof loader === 'function' ? loader : $.getJSON;
    }

    load() {
        if (typeof this.url !== 'string' || this.url.length === 0) {
            return Promise.reject(new Error('JsonUrlConfigProvider.url is required'));
        }

        return this.loader(this.url).then((jsonObject) => new RuntimeConfig({
            jsonObject: jsonObject,
            eventQueue: this.eventQueue,
            splashScreen: this.splashScreen
        }));
    }
}
