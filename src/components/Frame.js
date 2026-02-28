import Container from "./Container";
import FrameUI from "./ui/FrameUI";
import PropertyEvent from "./event/PropertyEvent";
import ComponentEvent from "./event/ComponentEvent";

export default class Frame extends Container {

    constructor() {
        super();
        this.legacyMaster = null;
        this.runtimeConfig = null;
        this.childsIndicateTop = null;
        this.childsIndicateLeft = null;
        this.childsIndicateRight = null;
        this.childsIndicateBottom = null;
        this.name;
        this.title;
        this.description;
        this.init();
    }

    init() {
        this.visible = false;
        this.setUI(FrameUI.createUi(this));
    }

    setName(name) {
        this.name = name;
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

    setMaster(master) {
        let oldValue = this.legacyMaster;
        this.legacyMaster = master;
        this.setRuntimeConfig(master);
        let event = new PropertyEvent(this, 'MASTER_CHANGED', oldValue, master);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getMaster() {
        if (this.legacyMaster != null) {
            return this.legacyMaster;
        }
        return this.runtimeConfig;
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

    setLeftSpaceSelector(selector) {
        let oldValue = this.childsIndicateLeft;
        this.childsIndicateLeft = selector;
        let event = new PropertyEvent(this, 'CHILDS_INDICATE_LEFT_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getLeftSpaceSelector() {
        if (this.childsIndicateLeft === null) {
            return this.ui.getDefaultLeftSpaceSelector(this);
        }
        return this.childsIndicateLeft;
    }

    setRightSpaceSelector(selector) {
        let oldValue = this.childsIndicateRight;
        this.childsIndicateRight = selector;
        let event = new PropertyEvent(this, 'CHILDS_INDICATE_RIGHT_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getRightSpaceSelector() {
        if (this.childsIndicateRight === null) {
            return this.ui.getDefaultRightSpaceSelector(this);
        }
        return this.childsIndicateRight;
    }

    setTopSpaceSelector(selector) {
        let oldValue = this.childsIndicateTop;
        this.childsIndicateTop = selector;
        let event = new PropertyEvent(this, 'CHILDS_INDICATE_TOP_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getTopSpaceSelector() {
        if (this.childsIndicateTop === null) {
            return this.ui.getDefaultTopSpaceSelector(this);
        }
        return this.childsIndicateTop;
    }

    setBottomSpaceSelector(indicate) {
        let oldValue = this.childsIndicateBottom;
        this.childsIndicateBottom = indicate;
        let event = new PropertyEvent(this, 'CHILDS_INDICATE_BOTTOM_CHANGED', oldValue, indicate);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getBottomSpaceSelector() {
        if (this.childsIndicateBottom === null) {
            return this.ui.getDefaultBottomSpaceSelector(this);
        }
        return this.childsIndicateBottom;
    }

    addTo(space, component) {
        this.attachComponent(component, this.resolveInsertSpaceSelector(space), space);
    }

    resolveInsertSpaceSelector(space) {
        if (space === 'left') {
            return this.getLeftSpaceSelector();
        }
        if (space === 'right') {
            return this.getRightSpaceSelector();
        }
        if (space === 'top') {
            return this.getTopSpaceSelector();
        }
        if (space === 'bottom') {
            return this.getBottomSpaceSelector();
        }
        return this.getSpaceSelector();
    }

    buildOf(environment) {
        let object = environment.getEnvironment();
        this.name = object.name;
        this.title = object.title;
        this.description = object.description;
        if (typeof object.space === 'string' && object.space.length > 0) {
            this.setInsertSpaceSelector(object.space);
        }
        let eventStartCreated = new ComponentEvent(environment, {}, 'COMPONENTS_START_CREATED', this);
        environment.fireCreatedStart(eventStartCreated);
        super.buildOf(environment);
        let eventCreated = new ComponentEvent(environment, {}, 'COMPONENTS_CREATED', this);
        environment.fireCreatedComplete(eventCreated);
    }

    toEnvironment() {
        let selfEnv = {};
        selfEnv.name = this.name;
        selfEnv.title = this.title;
        selfEnv.description = this.description;
        selfEnv.space = this.getInsertSpaceSelector();
        let max = this.components.length;
        if (max > 0) {
            selfEnv.childs = [];
            for (let i = 0; i < max; i++) {
                let component = this.components[i];
                let componentEnv = component.toEnvironment();
                let insertSpaceName = component.getInsertSpaceName();

                if (typeof insertSpaceName === 'string' && insertSpaceName.length > 0) {
                    componentEnv.space = insertSpaceName;
                } else if (componentEnv.space === this.getLeftSpaceSelector()) {
                    componentEnv.space = 'left';
                } else if (componentEnv.space === this.getRightSpaceSelector()) {
                    componentEnv.space = 'right';
                } else if (componentEnv.space === this.getTopSpaceSelector()) {
                    componentEnv.space = 'top';
                } else if (componentEnv.space === this.getBottomSpaceSelector()) {
                    componentEnv.space = 'bottom';
                } else if (componentEnv.space === this.getSpaceSelector()) {
                    componentEnv.space = 'center';
                } else {
                    componentEnv.space = 'default';
                }
                selfEnv.childs.push(componentEnv);
            }
        }
        return selfEnv;
    }

}
