import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import TabContainerUI from "./ui/TabContainerUI";

export default class TabContainer extends Container {

    constructor() {
        super();
        this.selectedModel = null;
        this.model = null;
        this.renderer = null;
        this.modelHandler = null;
        this.init();
    }

    init() {
        this.modelHandler = new ModelHandler(this);
        this.setUI(TabContainerUI.createUi(this));
    }

    setSelectedModel(selectedModel) {
        let normalized = typeof selectedModel === "undefined" ? null : selectedModel;
        let oldValue = this.selectedModel;
        if (oldValue === normalized) {
            return false;
        }
        this.selectedModel = normalized;
        let event = new PropertyEvent(this, this.contextSupport.SELECTED_MODEL_CHANGED, oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getSelectedModel() {
        return this.selectedModel;
    }

    addItem(item) {
        if (this.model == null || typeof this.model.addItem !== "function") {
            return false;
        }
        this.model.addItem(item);
        return true;
    }

    insertItemAt(idx, item) {
        if (this.model == null || typeof this.model.insertItem !== "function") {
            return false;
        }
        this.model.insertItem(idx, item);
        return true;
    }

    removeItemAt(idx) {
        if (this.model == null || typeof this.model.removeItemAt !== "function") {
            return false;
        }
        this.model.removeItemAt(idx);
        return true;
    }

    removeItemOf(value) {
        if (this.model == null || typeof this.model.getIndexOf !== "function") {
            return null;
        }
        let idx = this.model.getIndexOf(value);
        if (idx === -1) {
            return null;
        }
        if (typeof this.model.removeItemAt !== "function") {
            return null;
        }
        this.model.removeItemAt(idx);
        return idx;
    }

    getItemOf(id) {
        if (this.model == null || typeof this.model.getIndexOf !== "function" || typeof this.model.getItemAt !== "function") {
            return null;
        }
        let idx = this.model.getIndexOf(id);
        if (idx === -1) {
            return null;
        }
        return this.model.getItemAt(idx);
    }

    getSelectedItem() {
        let idx = this.getSelected();
        if (!Number.isInteger(idx) || idx < 0) {
            return null;
        }
        if (this.model == null || typeof this.model.getItemAt !== "function") {
            return null;
        }
        return this.model.getItemAt(idx);
    }

    getSelectedItemId() {
        let item = this.getSelectedItem();
        if (item == null) {
            return null;
        }
        if (typeof item.id === "string" && item.id.length > 0) {
            return item.id;
        }
        let tab = item.tab;
        if (tab != null && typeof tab.getID === "function") {
            return tab.getID();
        }
        return null;
    }

    setModel(model) {
        let normalized = typeof model === "undefined" ? null : model;
        let oldValue = this.model;
        if (oldValue === normalized) {
            return false;
        }
        this.model = normalized;
        let event = new PropertyEvent(this, 'MODEL_CHANGED', oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getModel() {
        return this.model;
    }

    setRenderer(renderer) {
        let normalized = typeof renderer === "undefined" ? null : renderer;
        let oldValue = this.renderer;
        if (oldValue === normalized) {
            return false;
        }
        this.renderer = normalized;
        let event = new PropertyEvent(this, 'RENDERER_CHANGED', oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getRenderer() {
        return this.renderer;
    }

    getSelected() {
        if (this.selectedModel == null || typeof this.selectedModel.getSelectedIndex !== "function") {
            return -1;
        }
        return this.selectedModel.getSelectedIndex();
    }

    getDisabled() {
        if (this.selectedModel == null || typeof this.selectedModel.getDisabledIndexes !== "function") {
            return [];
        }
        return this.selectedModel.getDisabledIndexes();
    }

    setSelected(idx) {
        if (this.selectedModel == null || typeof this.selectedModel.setSelectedIndex !== "function") {
            return false;
        }
        this.selectedModel.setSelectedIndex(idx);
        return true;
    }

    setSelectedByItemId(itemId) {
        if (typeof itemId !== "string" || itemId.length < 1) {
            return false;
        }
        if (this.model == null || typeof this.model.getIndexOf !== "function") {
            return false;
        }
        let idx = this.model.getIndexOf(itemId);
        if (idx < 0) {
            return false;
        }
        return this.setSelected(idx);
    }

    addDisabledIndexes(idx) {
        if (this.selectedModel == null || typeof this.selectedModel.addDisabledIndexes !== "function") {
            return false;
        }
        this.selectedModel.addDisabledIndexes(idx);
        return true;
    }

    removeDisabledIndexes(idx) {
        if (this.selectedModel == null || typeof this.selectedModel.removeDisabledIndexes !== "function") {
            return false;
        }
        this.selectedModel.removeDisabledIndexes(idx);
        return true;
    }

    isSelected(idx) {
        if (this.selectedModel == null || typeof this.selectedModel.isSelected !== "function") {
            return false;
        }
        return this.selectedModel.isSelected(idx);
    }

    isDisabled(idx) {
        if (this.selectedModel == null || typeof this.selectedModel.isDisabled !== "function") {
            return false;
        }
        return this.selectedModel.isDisabled(idx);
    }

    isSelectedByItemId(itemId) {
        if (typeof itemId !== "string" || itemId.length < 1) {
            return false;
        }
        let selectedId = this.getSelectedItemId();
        if (selectedId == null) {
            return false;
        }
        return selectedId === itemId;
    }



}

class ModelHandler {

    constructor(component) {
        this.component = component;
        this.component.addPropertyChangeListener(this);
        this.currentContainer;
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();

        if (name === 'MODEL_CHANGED') {

            let oldModel = propertyEvent.getOldValue();
            if (oldModel != null && typeof oldModel.removeStateChangedListener === "function") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            if (newModel != null && typeof newModel.addStateChangedListener === "function") {
                newModel.addStateChangedListener(this);
            }

        } else if (name === 'SELECTED_MODEL_CHANGED') {

            let oldModel = propertyEvent.getOldValue();
            if (oldModel != null && typeof oldModel.removeStateChangedListener === "function") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            if (newModel != null && typeof newModel.addStateChangedListener === "function") {
                newModel.addStateChangedListener(this);
            }
        }

        this.component.transform(this.component);
    }

    stateChanged(event) {
        this.component.transform(this.component);
        let type = event.getEventType();
        let data = event.getData();
        let selectedModel = this.component.getSelectedModel();
        if (selectedModel == null) {
            return;
        }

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
