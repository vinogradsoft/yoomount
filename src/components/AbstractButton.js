import Container from "./Container";
import ToolUI from "./ui/ToolUI";
import PropertyEvent from "./event/PropertyEvent";

export default class AbstractButton extends Container {

    constructor() {
        super();
        this.actionListeners = new Map();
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
        let evt = new PropertyEvent(this, this.contextSupport.MODEL_CHANGED, oldValue, model);
        this.contextSupport.getSupport(this).executeEvent(evt);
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
        this.comp.addPropertyChangeListener(this);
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
            this.comp.refreshUiAvailability();
        }
        this.comp.transform(this.comp);
    }

    stateChanged(e) {
        this.comp.transform(this.comp);
        this.comp.refreshUiAvailability();
    }

}
