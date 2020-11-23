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

        var evt = new PropertyEvent(this, this.contextSupport.COMPONENT_PLUGIN_CHANGED, oldValue, plugin);
        this.contextSupport.getSupport(this).executEvent(evt);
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
        var evt = new PropertyEvent(this, 'ICON_CHANGED', oldValue, svg);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getIcon() {
        return this.icon;
    }

    setLabel(text) {
        let oldValue = this.label;
        this.label = text;
        var evt = new PropertyEvent(this, 'LABEL_CHANGED', oldValue, text);
        this.contextSupport.getSupport(this).executEvent(evt);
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
            component.setIndicateInsert(this.getChildsIndicateOfHead());
        } else {
            component.setIndicateInsert(this.getChildsIndicate());
        }

        this.components.push(component);
        var evt = new PropertyEvent(this, this.contextSupport.COMPONENT_ADDED, null, component);
        this.contextSupport.getSupport(this).executEvent(evt);
        component.setParent(this);
    }

    getChildsIndicateOfHead() {
        if (this.childsIndicateHead === null) {
            return this.ui.getDefaultChildsIndicateHead(this);
        }
        return this.childsIndicateLeft;
    }

    setModel(model) {
        let oldValue = this.model;
        this.model = model;
        var evt = new PropertyEvent(this, this.contextSupport.SLOT_MODEL_CHANGED, oldValue, model);
        this.contextSupport.getSupport(this).executEvent(evt);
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

    constructor(comp) {
        this.comp = comp;
        this.comp.addPropertyChengeListener(this);
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name === 'SLOT_MODEL_CHANGED') {
            let oldModel = proppertyEvent.getOldValue();
            if (typeof oldModel !== "undefined") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = proppertyEvent.getNewValue();
            newModel.addStateChangedListener(this);
        }
        this.comp.transform(this.comp);
    }

    stateChanged(e) {
        this.comp.transform(this.comp);
    }

}