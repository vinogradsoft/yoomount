import Container from "./Container";
import SlotUI from "./ui/SlotUI";
import PropertyEvent from "./event/PropertyEvent";
import SlotModel from "./SlotModel";
import {normalizeHostedPluginRef} from "./HostedPluginReference";

export default class Slot extends Container {

    constructor() {
        super();
        this.name = 'Slot';
        this.model = new SlotModel();
        this.handler = new Handler(this);
        this.pluginId;
        this.pluginTarget = null;
        this.setUI(SlotUI.createUi(this));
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

    getPluginRef() {
        return normalizeHostedPluginRef(this.pluginTarget);
    }

    setPluginRef(ref) {
        let target = normalizeHostedPluginRef(ref);
        this.pluginTarget = target;
        this.pluginId = target != null ? target.pluginId : null;
    }

    setPluginId(id) {
        this.setPluginRef(id);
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

    setHeightPx(heightPx) {
        let model = this.getModel();
        return model != null && typeof model.setHeightPx === "function"
            ? model.setHeightPx(heightPx)
            : false;
    }

    getHeightPx() {
        let model = this.getModel();
        return model != null && typeof model.getHeightPx === "function"
            ? model.getHeightPx()
            : null;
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
