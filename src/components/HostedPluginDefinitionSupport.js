export default class HostedPluginDefinitionSupport {

    constructor(owner) {
        this.owner = owner;
        this.pluginDefinition = null;
        this.runtimeProfile = null;
    }

    getOwner() {
        return this.owner;
    }

    setPluginDefinition(pluginDefinition = null) {
        this.pluginDefinition = pluginDefinition != null && typeof pluginDefinition === "object"
            ? pluginDefinition
            : null;
        return this.pluginDefinition;
    }

    getPluginDefinition() {
        return this.pluginDefinition;
    }

    setRuntimeProfile(runtimeProfile = null) {
        this.runtimeProfile = typeof runtimeProfile === "string" && runtimeProfile.length > 0
            ? runtimeProfile
            : null;
        return this.runtimeProfile;
    }

    getRuntimeProfile() {
        return this.runtimeProfile;
    }
}
