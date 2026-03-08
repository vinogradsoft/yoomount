import Container from "./Container";
import ComponentRuntimePolicySupport from "./ComponentRuntimePolicySupport";
import PropertyEvent from "./event/PropertyEvent";

export default class Panel extends Container {

    constructor(data = {position: 'left'}) {
        super();
        this.position;
        this.selectedModel;
        this.handler = new Handler(this);
        this.runtimePolicy = new ComponentRuntimePolicySupport(this, {
            markerBase: "PANEL_RUNTIME"
        });
        this.init(data);
    }

    init(data) {
        this.setPosition(data.position);
    }

    setSelectedModel(selectedModel) {
        let oldValue = this.selectedModel;
        if (oldValue === selectedModel) {
            return false;
        }
        this.selectedModel = selectedModel;
        let event = new PropertyEvent(this, this.contextSupport.SELECTED_MODEL_CHANGED, oldValue, selectedModel);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getSelectedModel() {
        return this.selectedModel;
    }

    setPosition(position) {
        let oldValue = this.position;
        if (oldValue === position) {
            return false;
        }
        this.position = position;
        let event = new PropertyEvent(this, 'PANEL_POSITION', oldValue, position);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getPosition() {
        return this.position;
    }

    clearSelection() {
        let selectedModel = this.getSelectedModel();
        if (selectedModel == null || typeof selectedModel.clearSelection !== "function") {
            return false;
        }

        selectedModel.clearSelection();
        return true;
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
            if (oldModel != null && typeof oldModel.removeStateChangedListener === "function") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            if (newModel != null && typeof newModel.addStateChangedListener === "function") {
                newModel.addStateChangedListener(this);
            }
        }
        if (typeof this.component.syncSelectionState === "function") {
            this.component.syncSelectionState();
        }
        if (this.component.getUI() != null) {
            this.component.transform(this.component);
        }
    }

    stateChanged(event) {
        if (typeof this.component.syncSelectionState === "function") {
            this.component.syncSelectionState();
        }
        if (this.component.getUI() != null) {
            this.component.transform(this.component);
        }
    }

}
