import {normalizeRecordReplayConfig} from "./RecordReplayAssemblyConfig";
import {
    diagnosePluginAssemblyConfig,
    normalizePluginAssemblyConfig
} from "./PluginAssemblyConfig";
import {cloneQueueTransportConfig, normalizeQueueTransportConfig} from "./QueueTransportConfig";
import {
    createFrameEnvironmentDefinition,
    diagnoseRuntimeLayoutConfig,
    normalizeRuntimeLayoutConfig
} from "./RuntimeLayoutConfig";
import {
    diagnoseRuntimeThemeConfig,
    normalizeRuntimeThemeConfig
} from "./RuntimeThemeConfig";
import {normalizeBusCausalityPolicy} from "../bus/BusCausalityPolicy";

export default class RuntimeConfig {

    constructor({
        jsonObject = {},
        queueTransport = null
    } = {}) {
        this.jsonObject = this.resolveJsonObject(jsonObject);
        this.queueTransportConfig = normalizeQueueTransportConfig(queueTransport);
        this.pluginAssemblyConfig = null;
        this.layoutConfig = null;
        this.themeConfig = null;
        this.frameEnvironmentDefinition = null;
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

    getCausalityPolicyConfig() {
        let automation = this.getAutomationConfig();
        return normalizeBusCausalityPolicy(automation != null ? automation.causalityPolicy : null);
    }

    getPluginAssemblyConfig() {
        if (this.pluginAssemblyConfig == null) {
            this.pluginAssemblyConfig = normalizePluginAssemblyConfig(this.jsonObject.plugins);
        }
        return this.pluginAssemblyConfig;
    }

    getPluginAssemblyDiagnostics() {
        return diagnosePluginAssemblyConfig(this.jsonObject.plugins);
    }

    getLayoutConfig() {
        if (this.layoutConfig == null) {
            this.layoutConfig = normalizeRuntimeLayoutConfig(this.jsonObject);
        }
        return this.layoutConfig;
    }

    getLayoutDiagnostics() {
        return diagnoseRuntimeLayoutConfig(this.jsonObject);
    }

    getThemeConfig() {
        if (this.themeConfig == null) {
            this.themeConfig = normalizeRuntimeThemeConfig(this.jsonObject);
        }
        return this.themeConfig;
    }

    getThemeDiagnostics() {
        return diagnoseRuntimeThemeConfig(this.jsonObject);
    }

    getFrameEnvironmentDefinition() {
        if (this.frameEnvironmentDefinition == null) {
            this.frameEnvironmentDefinition = createFrameEnvironmentDefinition(this.jsonObject);
        }
        return this.frameEnvironmentDefinition;
    }

    resolveJsonObject(jsonObject) {
        if (jsonObject && typeof jsonObject === 'object') {
            return jsonObject;
        }
        return {};
    }
}
