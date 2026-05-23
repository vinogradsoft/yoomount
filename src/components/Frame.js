import Container from "./Container";
import FrameUI from "./ui/FrameUI";
import PropertyEvent from "./event/PropertyEvent";
import ComponentEvent from "./event/ComponentEvent";
import {writeFrameLayoutConfig} from "../bootstrap/RuntimeLayoutConfig";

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
        let layoutState = {};

        let runtime = this.getRuntimeContractEnvironment();
        if (runtime != null) {
            layoutState.runtime = runtime;
        }
        let overrides = this.getRoleOverridesEnvironment();
        if (overrides != null) {
            layoutState.roleOverrides = overrides;
        }
        let components = this.getChildComponents();
        let max = components.length;
        if (max > 0) {
            layoutState.children = [];
            for (let i = 0; i < max; i++) {
                let component = components[i];
                let componentEnv = component.toConfig();
                componentEnv.role = component.getRole() || 'default';
                layoutState.children.push(componentEnv);
            }
        }

        let env = writeFrameLayoutConfig(runtimeConfigObject, layoutState);
        env.name = this.name;
        env.title = this.title;
        env.description = this.description;
        return env;
    }

}
