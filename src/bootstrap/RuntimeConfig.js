import {normalizeRecordReplayConfig} from "./RecordReplayAssemblyConfig";
import {normalizePluginAssemblyConfig} from "./PluginAssemblyConfig";
import {cloneQueueTransportConfig, normalizeQueueTransportConfig} from "./QueueTransportConfig";

export default class RuntimeConfig {

    constructor({
        jsonObject = {},
        queueTransport = null
    } = {}) {
        this.jsonObject = this.resolveJsonObject(jsonObject);
        this.queueTransportConfig = normalizeQueueTransportConfig(queueTransport);
        this.pluginAssemblyConfig = null;
    }

    getJsonObject() {
        return this.jsonObject;
    }

    getQueueTransportConfig() {
        return cloneQueueTransportConfig(this.queueTransportConfig);
    }

    getAutomationConfig() {
        let jsonObject = this.getJsonObject();
        if (jsonObject != null && typeof jsonObject.automation === "object" && jsonObject.automation != null) {
            return jsonObject.automation;
        }
        return {};
    }

    getRecordReplayConfig() {
        let automation = this.getAutomationConfig();
        return normalizeRecordReplayConfig(automation != null ? automation.recordReplay : null);
    }

    getPluginAssemblyConfig() {
        if (this.pluginAssemblyConfig == null) {
            this.pluginAssemblyConfig = normalizePluginAssemblyConfig(this.jsonObject.plugins);
        }
        return this.pluginAssemblyConfig;
    }

    resolveJsonObject(jsonObject) {
        if (jsonObject && typeof jsonObject === 'object') {
            return jsonObject;
        }
        return {};
    }
}
