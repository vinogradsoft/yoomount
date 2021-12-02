import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";

export default class Panel extends Container {

    constructor(data = {position: 'left'}) {
        super();
        this.position;
        this.selectedModel;
        this.handler = new Handler(this);
        this.init(data);
    }

    init(data) {
        
        this.sender;
        this.stateSubscribe = false;
        this.stateAccept = false;
        this.setPosition(data.position);
    }

    getSender() {
        return this.sender;
    }

    setSender(sender) {
        this.sender = sender;
    }

    setStateAccept(state) {
        this.stateAccept = state;
    }

    setStateSubscribe(state) {
        this.stateSubscribe = state;
    }

    getStateAccept() {
        return this.stateAccept;
    }

    getStateSubscribe() {
        return this.stateSubscribe;
    }

    setSelectedModel(selectedModel) {
        let oldValue = this.selectedModel;
        this.selectedModel = selectedModel;
        let event = new PropertyEvent(this, this.contextSupport.SELECTED_MODEL_CHANGED, oldValue, selectedModel);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getSelectedModel() {
        return this.selectedModel;
    }

    setPosition(position) {
        let oldValue = this.position;
        this.position = position;
        let event = new PropertyEvent(this, 'PANEL_POSITION', oldValue, position);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getPosition() {
        return this.position;
    }
}

class Handler {

    constructor(component) {
        this.component = component;
        this.component.addPropertyChangeListener(this);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'SELECTED_MODEL_CHANGED') {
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