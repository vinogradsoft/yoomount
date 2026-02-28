import Container from "./Container";
import FrameUI from "./ui/FrameUI";
import PropertyEvent from "./event/PropertyEvent";
import ComponentEvent from "./event/ComponentEvent";
import SlotSchema from "./SlotSchema";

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
        this.slotSchema = this.createSlotSchema();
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

    getSlotSchema() {
        return this.slotSchema;
    }

    getSlotSelector(slotName) {
        let slot = this.resolveSlot(slotName);
        return slot.selector;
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

    applySlotOverrides(slots) {
        if (slots == null || typeof slots !== 'object') {
            return;
        }

        let entries = Object.entries(slots);
        let max = entries.length;
        for (let i = 0; i < max; i++) {
            let entry = entries[i];
            this.setSlotSelector(entry[0], entry[1]);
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
        let slot = this.resolveSlot(space);
        this.attachComponent(component, slot.selector, slot.name);
    }

    resolveSlot(space) {
        return this.slotSchema.resolve(space, this, 'Frame');
    }

    buildFromEnvironment(environment) {
        let object = environment.getEnvironment();
        this.name = object.name;
        this.title = object.title;
        this.description = object.description;
        if (typeof object.space === 'string' && object.space.length > 0) {
            this.setInsertSpaceSelector(object.space);
        }
        this.applySlotOverrides(object.slots);
        let eventStartCreated = new ComponentEvent(environment, {}, 'COMPONENTS_START_CREATED', this);
        environment.fireCreatedStart(eventStartCreated);
        super.buildFromEnvironment(environment);
        let eventCreated = new ComponentEvent(environment, {}, 'COMPONENTS_CREATED', this);
        environment.fireCreatedComplete(eventCreated);
    }

    toConfig({legacy = false} = {}) {
        let selfEnv = {};
        let childKey = legacy ? 'childs' : 'children';
        selfEnv.name = this.name;
        selfEnv.title = this.title;
        selfEnv.description = this.description;
        selfEnv.space = this.getInsertSpaceSelector();
        let slots = this.getSlotOverridesEnvironment();
        if (slots != null) {
            selfEnv.slots = slots;
        }
        let max = this.components.length;
        if (max > 0) {
            selfEnv[childKey] = [];
            for (let i = 0; i < max; i++) {
                let component = this.components[i];
                let componentEnv = component.toConfig({legacy: legacy});
                let insertSpaceName = component.getInsertSpaceName();
                componentEnv.space = this.slotSchema.serialize(insertSpaceName, componentEnv.space, this) || 'default';
                selfEnv[childKey].push(componentEnv);
            }
        }
        return selfEnv;
    }

    getSlotOverridesEnvironment() {
        let slots = {};

        if (typeof this.childsIndicateTop === 'string' && this.childsIndicateTop.length > 0) {
            slots.top = this.childsIndicateTop;
        }
        if (typeof this.childsIndicateLeft === 'string' && this.childsIndicateLeft.length > 0) {
            slots.left = this.childsIndicateLeft;
        }
        if (typeof this.spaceSelector === 'string' && this.spaceSelector.length > 0) {
            slots.center = this.spaceSelector;
        }
        if (typeof this.childsIndicateRight === 'string' && this.childsIndicateRight.length > 0) {
            slots.right = this.childsIndicateRight;
        }
        if (typeof this.childsIndicateBottom === 'string' && this.childsIndicateBottom.length > 0) {
            slots.bottom = this.childsIndicateBottom;
        }

        return Object.keys(slots).length > 0 ? slots : null;
    }

}
