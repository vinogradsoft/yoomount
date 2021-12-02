import Container from "./Container";
import SlotUI from "./ui/SlotUI";
import PropertyEvent from "./event/PropertyEvent";

export default class Slot extends Container {

    constructor() {
        super();
        this.handler = new Handler(this);
        this.pluginName;
        this.setUI(SlotUI.createUi(this));
    }

    setPlugin(plugin) {
        let oldValue = this.plugin;
        this.plugin = plugin;

        if (plugin != null) {
            this.addTo('control', plugin);
        }

        let evt = new PropertyEvent(this, this.contextSupport.COMPONENT_PLUGIN_CHANGED, oldValue, plugin);
        this.contextSupport.getSupport(this).executeEvent(evt);
    }

    getPluginName() {
        return this.pluginName;
    }

    setPluginName(name) {
        this.pluginName = name;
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

    addTo(space, component) {
        if (component === this) {
            throw new Error('Component ' + component + " added himself!");
        }
        let parent = component.getParent();
        if (parent != null) {
            parent.removeComponentOf(component.getID());
        }

        if (space === 'head') {
            component.setInsertSpaceSelector(this.getHeadSpaceSelector());
        } else {
            component.setInsertSpaceSelector(this.getSpaceSelector());
        }

        this.components.push(component);
        let event = new PropertyEvent(this, this.contextSupport.COMPONENT_ADDED, null, component);
        this.contextSupport.getSupport(this).executeEvent(event);
        component.setParent(this);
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
        let event = new PropertyEvent(this, 'HEAD_SPACE_SELECTOR_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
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