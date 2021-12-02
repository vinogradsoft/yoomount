import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import TabContainerUI from "./ui/TabContainerUI";
import DefaultTebContainerModel from "./DefaultTebContainerModel";
import DefaultInstrumentRenderer from "./DefaultInstrumentRenderer";

export default class TabContainer extends Container {

    constructor() {
        super();
        this.selectedModel;
        this.model;
        this.renderer;
        this.init();
    }

    init() {
        this.setUI(TabContainerUI.createUi(this));
        this.modelHandler = new ModelHandler(this);
        this.selectedModel.addStateChangedListener(this.modelHandler);
        let defModel = new DefaultTebContainerModel();
        defModel.addStateChangedListener(this.modelHandler);
        this.setModel(defModel);
        this.setRenderer(new DefaultInstrumentRenderer());
    }

    setSelectedModel(selectedModel) {
        let oldValue = this.selectedModel;
        this.selectedModel = selectedModel;
        let evt = new PropertyEvent(this, this.contextSupport.SELECTED_MODEL_CHANGED, oldValue, selectedModel);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getSelectedModel() {
        return this.selectedModel;
    }

    addItem(item) {
        this.model.addItem(item);
    }

    insertItemAt(idx, item) {
        this.model.insertItem(idx, item)
    }

    removeItemAt(idx) {
        this.model.removeItemAt(idx);
    }

    removeItemOf(value) {
        let idx = this.model.getIndexOf(value);
        if (idx === -1) {
            return;
        }
        this.model.removeItemAt(idx);
    }

    getItemOf(id) {
        let idx = this.model.getIndexOf(id);
        if (idx === -1) {
            return null;
        }
        return this.model.getItemAt(idx);
    }

    setModel(model) {
        let oldValue = this.model;
        this.model = model;
        let evt = new PropertyEvent(this, 'MODEL_CHANGED', oldValue, model);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getModel() {
        return this.model;
    }

    setRenderer(renderer) {
        let oldValue = this.renderer;
        this.renderer = renderer;
        let evt = new PropertyEvent(this, 'RENDERER_CHANGED', oldValue, renderer);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getRenderer() {
        return this.renderer;
    }

    getSelected() {
        return this.selectedModel.getSelectedIndex();
    }

    getDisabled() {
        return this.selectedModel.getDisabledIndexes();
    }

    setSelected(idx) {
        this.selectedModel.setSelectedIndex(idx);
    }

    addDisabledIndexes(idx) {
        this.selectedModel.addDisabledIndexes(idx);
    }

    removeDisabledIndexes(idx) {
        this.selectedModel.removeDisabledIndexes(idx);
    }

    isSelected(idx) {
        return this.selectedModel.isSelected(idx);
    }

    isDisabled(idx) {
        return this.selectedModel.isDisabled(idx);
    }

}

class ModelHandler {

    constructor(comp) {
        this.comp = comp;
        this.comp.addPropertyChengeListener(this);
        this.currentContainer;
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

        } else if (name === 'SELECTED_MODEL_CHANGED') {

            let oldModel = propertyEvent.getOldValue();
            if (typeof oldModel !== "undefined") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            newModel.addStateChangedListener(this);
        }

        this.comp.transform(this.comp);
    }

    stateChanged(e) {
        this.comp.transform(this.comp);
        let type = e.getEventType();
        let data = e.getData();
        let selectedModel = this.comp.getSelectedModel();

        if (type === 'INSERT_ITEM') {
            selectedModel.setSelectedIndex(data.index);
        } else if (type === 'REMOVE_ITEM') {

            let selectedIndex = selectedModel.getSelectedIndex();
            if (selectedIndex === data.index) {
                selectedModel.clearSelection();
                return;
            }

            if (selectedIndex > data.index) {
                selectedIndex--;
                selectedModel.setSelectedIndex(selectedIndex);
            }

        } else if (type === 'CLEAR_ITEMS') {
            selectedModel.clearSelection();
        }
    }
}