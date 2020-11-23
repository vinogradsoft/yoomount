import Container from "./Container";
import ToolUI from "./ui/ToolUI";
import PropertyEvent from "./event/PropertyEvent";

export default class Tool extends Container {

    constructor() {
        super();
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

    actionPerformed(e) {
        for (let [key, listener] of this.actionListeners) {
            listener.actionPerformed(e);
        }
    }

    setModel(model) {
        let oldValue = this.model;
        this.model = model;
        var evt = new PropertyEvent(this, this.contextSupport.MODEL_CHANGED, oldValue, model);
        this.contextSupport.getSupport(this).executEvent(evt);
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

    constructor(comp) {
        this.comp = comp;
        this.comp.addPropertyChengeListener(this);
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name === 'MODEL_CHANGED') {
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