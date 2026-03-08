import Container from "./Container";
import FrameUI from "./ui/FrameUI";
import PropertyEvent from "./event/PropertyEvent";
import ComponentEvent from "./event/ComponentEvent";
import SlotSchema from "./SlotSchema";

export default class Frame extends Container {

    constructor() {
        super();
        this.runtimeConfig = null;
        this.topSpaceSelector = null;
        this.leftSpaceSelector = null;
        this.rightSpaceSelector = null;
        this.bottomSpaceSelector = null;
        this.name;
        this.title;
        this.description;
        this.init();
    }

    init() {
        this.visible = false;
        this.setUI(FrameUI.createUi(this));
    }

    createSlotSchema() {
        return new SlotSchema({defaultSlotName: 'center'})
            .register('top', (frame) => frame.getTopSpaceSelector())
            .register('left', (frame) => frame.getLeftSpaceSelector())
            .register('center', (frame) => frame.getSpaceSelector(), ['default'])
            .register('right', (frame) => frame.getRightSpaceSelector())
            .register('bottom', (frame) => frame.getBottomSpaceSelector());
    }

    setSlotSelector(slotName, selector) {
        let normalizedName = this.slotSchema.assertSupported(slotName, 'Frame');
        if (typeof selector !== 'string' || selector.length < 1) {
            throw new Error('Frame slot "' + normalizedName + '" selector must be a non-empty string');
        }

        if (normalizedName === 'top') {
            this.setTopSpaceSelector(selector);
        } else if (normalizedName === 'left') {
            this.setLeftSpaceSelector(selector);
        } else if (normalizedName === 'center') {
            this.setSpaceSelector(selector);
        } else if (normalizedName === 'right') {
            this.setRightSpaceSelector(selector);
        } else if (normalizedName === 'bottom') {
            this.setBottomSpaceSelector(selector);
        }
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
        let oldValue = this.leftSpaceSelector;
        this.leftSpaceSelector = selector;
        this.syncSlotOverride('left', selector);
        let event = new PropertyEvent(this, 'LEFT_SPACE_SELECTOR_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getLeftSpaceSelector() {
        if (this.leftSpaceSelector === null) {
            return this.ui.getDefaultLeftSpaceSelector(this);
        }
        return this.leftSpaceSelector;
    }

    setRightSpaceSelector(selector) {
        let oldValue = this.rightSpaceSelector;
        this.rightSpaceSelector = selector;
        this.syncSlotOverride('right', selector);
        let event = new PropertyEvent(this, 'RIGHT_SPACE_SELECTOR_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getRightSpaceSelector() {
        if (this.rightSpaceSelector === null) {
            return this.ui.getDefaultRightSpaceSelector(this);
        }
        return this.rightSpaceSelector;
    }

    setTopSpaceSelector(selector) {
        let oldValue = this.topSpaceSelector;
        this.topSpaceSelector = selector;
        this.syncSlotOverride('top', selector);
        let event = new PropertyEvent(this, 'TOP_SPACE_SELECTOR_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getTopSpaceSelector() {
        if (this.topSpaceSelector === null) {
            return this.ui.getDefaultTopSpaceSelector(this);
        }
        return this.topSpaceSelector;
    }

    setBottomSpaceSelector(indicate) {
        let oldValue = this.bottomSpaceSelector;
        this.bottomSpaceSelector = indicate;
        this.syncSlotOverride('bottom', indicate);
        let event = new PropertyEvent(this, 'BOTTOM_SPACE_SELECTOR_CHANGED', oldValue, indicate);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setSpaceSelector(selector) {
        super.setSpaceSelector(selector);
        this.syncSlotOverride('center', selector);
    }

    getBottomSpaceSelector() {
        if (this.bottomSpaceSelector === null) {
            return this.ui.getDefaultBottomSpaceSelector(this);
        }
        return this.bottomSpaceSelector;
    }

    buildFromEnvironment(environment) {
        let object = environment.getDefinition();
        this.name = object.name;
        this.title = object.title;
        this.description = object.description;
        if (typeof object.space === 'string' && object.space.length > 0) {
            this.setInsertSpaceSelector(object.space);
        }
        let eventStartCreated = new ComponentEvent(environment, {}, 'COMPONENTS_START_CREATED', this);
        environment.notifyBuildStarted(eventStartCreated);
        super.buildFromEnvironment(environment);
        let eventCreated = new ComponentEvent(environment, {}, 'COMPONENTS_CREATED', this);
        environment.notifyBuildCompleted(eventCreated);
    }

    toConfig() {
        let selfEnv = {};
        selfEnv.name = this.name;
        selfEnv.title = this.title;
        selfEnv.description = this.description;
        selfEnv.space = this.getInsertSpaceSelector();
        let slots = super.getSlotOverridesEnvironment();
        if (slots != null) {
            selfEnv.slots = slots;
        }
        let max = this.components.length;
        if (max > 0) {
            selfEnv.children = [];
            for (let i = 0; i < max; i++) {
                let component = this.components[i];
                let componentEnv = component.toConfig();
                let insertSpaceName = component.getInsertSpaceName();
                componentEnv.space = this.slotSchema.serialize(insertSpaceName, componentEnv.space, this) || 'default';
                selfEnv.children.push(componentEnv);
            }
        }
        return selfEnv;
    }

}
