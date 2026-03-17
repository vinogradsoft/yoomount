import Container from "./Container";
import SlotUI from "./ui/SlotUI";
import PropertyEvent from "./event/PropertyEvent";
import SlotSchema from "./SlotSchema";
import SlotModel from "./SlotModel";

export default class Slot extends Container {

    constructor() {
        super();
        this.name = 'Slot';
        this.model = new SlotModel();
        this.handler = new Handler(this);
        this.pluginId;
        this.setUI(SlotUI.createUi(this));
    }

    createSlotSchema() {
        return new SlotSchema({defaultSlotName: 'control'})
            .register('head', (component) => component.getHeadSpaceSelector())
            .register('control', (component) => component.getSpaceSelector(), ['default']);
    }

    setSlotSelector(slotName, selector) {
        let normalizedName = this.slotSchema.assertSupported(slotName, 'Slot');
        if (typeof selector !== 'string' || selector.length < 1) {
            throw new Error('Slot slot "' + normalizedName + '" selector must be a non-empty string');
        }

        if (normalizedName === 'head') {
            this.setHeadSpaceSelector(selector);
        } else if (normalizedName === 'control') {
            this.setSpaceSelector(selector);
        }
    }

    setPlugin(plugin) {
        let oldValue = this.plugin;
        if (oldValue === plugin) {
            return false;
        }

        if (oldValue != null && oldValue.getParent() === this) {
            this.removeComponent(oldValue);
        }

        this.plugin = plugin;

        if (plugin != null && plugin.getParent() !== this) {
            this.addTo('control', plugin);
            if (typeof plugin.getTitle === "function") {
                this.setLabel(plugin.getTitle());
            }
            if (typeof plugin.getIcon === "function") {
                this.setIcon(plugin.getIcon());
            }
        }

        let evt = new PropertyEvent(this, this.contextSupport.COMPONENT_PLUGIN_CHANGED, oldValue, plugin);
        this.contextSupport.getSupport(this).executeEvent(evt);
        return true;
    }

    getPluginId() {
        return this.pluginId;
    }

    setPluginId(id) {
        this.pluginId = id;
    }

    setIcon(svg) {
        let oldValue = this.icon;
        this.icon = svg;
        let event = new PropertyEvent(this, 'ICON_CHANGED', oldValue, svg);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getIcon() {
        return this.icon;
    }

    setLabel(text) {
        let oldValue = this.label;
        this.label = text;
        let event = new PropertyEvent(this, 'LABEL_CHANGED', oldValue, text);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getLabel() {
        return this.label;
    }

    getHeadSpaceSelector() {
        if (this.headSpaceSelector === null) {
            return this.ui.getDefaultHeadSpaceSelector(this);
        }
        return this.headSpaceSelector;
    }

    setHeadSpaceSelector(selector) {
        let oldValue = this.headSpaceSelector;
        this.headSpaceSelector = selector;
        this.syncSlotOverride('head', selector);
        let event = new PropertyEvent(this, 'HEAD_SPACE_SELECTOR_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setSpaceSelector(selector) {
        super.setSpaceSelector(selector);
        this.syncSlotOverride('control', selector);
    }

    setModel(model) {
        let oldValue = this.model;
        this.model = model;
        let event = new PropertyEvent(this, this.contextSupport.SLOT_MODEL_CHANGED, oldValue, model);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getModel() {
        return this.model;
    }

    setSelected(select) {
        this.model.setSelected(select);
    }

    setEnable(enable) {
        this.model.setEnabled(enable);
    }

    isSelected() {
        return this.model.isSelected();
    }

    isEnable() {
        return this.model.isEnabled();
    }

    getPlugin() {
        return this.plugin;
    }
}

class Handler {

    constructor(component) {
        this.component = component;
        this.component.addPropertyChangeListener(this);
        let model = this.component.getModel();
        if (model != null && typeof model.addStateChangedListener === "function") {
            model.addStateChangedListener(this);
        }
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'SLOT_MODEL_CHANGED') {
            let oldModel = propertyEvent.getOldValue();
            if (typeof oldModel !== "undefined") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            newModel.addStateChangedListener(this);
        }
        this.component.transform(this.component);
    }

    stateChanged(event) {
        this.component.transform(this.component);
    }

}
