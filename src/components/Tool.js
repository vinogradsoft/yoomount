import Container from "./Container";
import ToolUI from "./ui/ToolUI";
import PropertyEvent from "./event/PropertyEvent";

export default class Tool extends Container {

    constructor() {
        super();
        this.name = "Tool";
        this.icon;
        this.handler;
        this.actionListeners = new Map();
        this.label = '';
        this.init();
    }

    init() {
        this.handler = this.createHandler();
        this.setUI(ToolUI.createUi(this));
    }

    createHandler() {
        return new Handler(this);
    }

    setActionCommand(command) {
        this.model.setActionCommand(command);
    }

    getActionCommand() {
        return this.model.getActionCommand();
    }

    addActionListener(listener) {
        this.actionListeners.set(listener, listener);
    }

    removeActionListener(listener) {
        this.actionListeners.delete(listener);
    }

    actionPerformed(event) {
        for (let [key, listener] of this.actionListeners) {
            listener.actionPerformed(event);
        }
    }

    setModel(model) {
        let oldValue = this.model;
        this.model = model;
        let event = new PropertyEvent(this, this.contextSupport.MODEL_CHANGED, oldValue, model);
        this.contextSupport.getSupport(this).executeEvent(event);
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

}

class Handler {

    constructor(component) {
        this.component = component;
        this.component.addPropertyChangeListener(this);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'MODEL_CHANGED') {
            let oldModel = propertyEvent.getOldValue();
            if (typeof oldModel !== "undefined") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            newModel.addStateChangedListener(this);
            this.component.refreshUiAvailability();
        }
        this.component.transform(this.component);
    }

    stateChanged(event) {
        this.component.transform(this.component);
        this.component.refreshUiAvailability();
    }

}
