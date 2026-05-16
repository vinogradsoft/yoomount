import Container from "./Container";
import FrameUI from "./ui/FrameUI";
import PropertyEvent from "./event/PropertyEvent";
import ComponentEvent from "./event/ComponentEvent";

function cloneConfigValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneConfigValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneConfigValue(value[key]);
        }
        return result;
    }

    return value;
}

export default class Frame extends Container {

    constructor() {
        super();
        this.runtimeConfig = null;
        this.name = 'Frame';
        this.title;
        this.description;
        this.init();
    }

    init() {
        this.visible = false;
        this.setUI(FrameUI.createUi(this));
    }

    getName() {
        return this.name;
    }

    setTitle(title) {
        this.title = title;
    }

    getTitle() {
        return this.title;
    }

    setDescription(description) {
        this.description = description;
    }

    getDescription() {
        return this.description;
    }

    setRuntimeConfig(runtimeConfig) {
        let oldValue = this.runtimeConfig;
        this.runtimeConfig = runtimeConfig;
        let event = new PropertyEvent(this, 'RUNTIME_CONFIG_CHANGED', oldValue, runtimeConfig);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getRuntimeConfig() {
        return this.runtimeConfig;
    }

    buildFromEnvironment(environment) {
        let object = environment.getDefinition();
        this.name = object.name;
        this.title = object.title;
        this.description = object.description;
        let eventStartCreated = new ComponentEvent(environment, {}, 'COMPONENTS_START_CREATED', this);
        environment.notifyBuildStarted(eventStartCreated);
        super.buildFromEnvironment(environment);
        let eventCreated = new ComponentEvent(environment, {}, 'COMPONENTS_CREATED', this);
        environment.notifyBuildCompleted(eventCreated);
    }

    toConfig() {
        let runtimeConfig = this.getRuntimeConfig();
        let runtimeConfigObject = runtimeConfig != null && typeof runtimeConfig.getJsonObject === "function"
            ? runtimeConfig.getJsonObject()
            : null;
        let env = runtimeConfigObject != null && typeof runtimeConfigObject === "object"
            ? cloneConfigValue(runtimeConfigObject)
            : {};

        env.name = this.name;
        env.title = this.title;
        env.description = this.description;
        let runtime = this.getRuntimeContractEnvironment();
        if (runtime != null) {
            env.runtime = runtime;
        } else {
            delete env.runtime;
        }
        let overrides = this.getRoleOverridesEnvironment();
        if (overrides != null) {
            env.roleOverrides = overrides;
        } else {
            delete env.roleOverrides;
        }
        let max = this.components.length;
        if (max > 0) {
            env.children = [];
            for (let i = 0; i < max; i++) {
                let component = this.components[i];
                let componentEnv = component.toConfig();
                componentEnv.role = component.getRole() || 'default';
                env.children.push(componentEnv);
            }
        } else {
            delete env.children;
        }
        return env;
    }

}
