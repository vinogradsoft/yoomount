import Panel from "./Panel";
import SelectedInstrumentsModel from "./SelectedInstrumentsModel";
import InstrumentsUI from "./ui/InstrumentsUI";
import PropertyEvent from "./event/PropertyEvent";
import Tool from "./Tool";
import PluginEmbeddingSupport from "./PluginEmbeddingSupport";
import DefaultInstrumentsModel from "./DefaultInstrumentsModel";
import DefaultInstrumentRenderer from "./DefaultInstrumentRenderer";

export default class Instruments extends Panel {

    constructor(data = {position: 'left'}) {
        super(data);
        this.model;
    }

    init(data) {
        this.name = 'Instruments';
        this.position = data.position;
        this.pluginEmbedding = new PluginEmbeddingSupport(this);
        this.setSelectedModel(new SelectedInstrumentsModel());
        this.setUI(InstrumentsUI.createUi(this));
        this.setPosition(data.position);
        this.modelHandler = new ModelHandler(this);
        this.selectedModel.addStateChangedListener(this.modelHandler);
        let defModel = new DefaultInstrumentsModel();
        defModel.addStateChangedListener(this.modelHandler);
        this.setModel(defModel);
        this.setRenderer(new DefaultInstrumentRenderer());
    }

    getName() {
        return this.name;
    }

    setName(name) {
        this.name = name;
    }

    getType() {
        return 'system';
    }

    getPluginEmbedding() {
        return this.pluginEmbedding;
    }

    getHostedPluginRuntimeProfile() {
        return "panel-docked";
    }

    togglePluginById(pluginName) {
        if (typeof pluginName !== "string" || pluginName.length < 1) {
            return false;
        }
        let idx = this.model.getIndexOf(pluginName);
        if (idx !== -1) {
            this.model.removeItemAt(idx);
            return true;
        }
        let id = 'cmln-' + this.ui.createId();

        this.addItem({
            id: id,
            name: pluginName
        });
        return true;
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

    removeItemOf(name) {
        let idx = this.model.getIndexOf(name);
        if (idx === -1) {
            return null;
        }
        this.model.removeItemAt(idx);
    }

    getItemOf(name) {
        let idx = this.model.getIndexOf(name);
        if (idx === -1) {
            return null;
        }
        return this.model.getItemAt(idx);
    }

    setModel(model) {
        let oldValue = this.model;
        this.model = model;
        let event = new PropertyEvent(this, 'MODEL_CHANGED', oldValue, model);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getModel() {
        return this.model;
    }

    setRenderer(renderer) {
        let oldValue = this.renderer;
        this.renderer = renderer;
        let event = new PropertyEvent(this, 'RENDERER_CHANGED', oldValue, renderer);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getRenderer() {
        return this.renderer;
    }

    getSelected() {
        return this.selectedModel.getSelectedIndex();
    }

    getDisabledIds() {
        return this.selectedModel.getDisabledIds();
    }

    setSelected(index) {
        this.selectedModel.setSelectedIndex(index);
    }

    selectItemById(itemId) {
        if (typeof itemId !== "string" || itemId.length < 1) {
            return false;
        }

        let model = this.getModel();
        let selectedModel = this.getSelectedModel();
        if (model == null || selectedModel == null) {
            return false;
        }

        let index = typeof model.getIndexOfId === "function"
            ? model.getIndexOfId(itemId)
            : -1;
        if (index === -1) {
            return false;
        }

        if (typeof selectedModel.isDisabled === "function" && selectedModel.isDisabled(itemId)) {
            return false;
        }

        if (typeof selectedModel.getSelectedIndex === "function" && selectedModel.getSelectedIndex() === index) {
            return false;
        }

        if (typeof selectedModel.setSelectedIndex !== "function") {
            return false;
        }

        selectedModel.setSelectedIndex(index);
        return true;
    }

    addDisabledIds(ids) {
        this.selectedModel.addDisabledIds(ids);
    }

    removeDisabledIds(ids) {
        this.selectedModel.removeDisabledIds(ids);
    }

    isSelected() {
        return this.selectedModel.isSelected();
    }

    isDisabled(id) {
        return this.selectedModel.isDisabled(id);
    }

    getComponentOf(command) {
        if (this.components.length === 0) {
            return null;
        }

        let idx = this.components.findIndex(function (currentValue) {
            if (!(currentValue instanceof Tool)) {
                return false;
            }
            return currentValue.getActionCommand() === command;
        });

        return this.getComponentAt(idx);
    }

    handlePluginRegistered(pluginName) {
        if (this.modelHandler == null || typeof this.modelHandler.handlePluginRegistered !== "function") {
            return false;
        }

        return this.modelHandler.handlePluginRegistered(pluginName);
    }
}

class ModelHandler {

    constructor(comp) {
        this.comp = comp;
        this.comp.addPropertyChangeListener(this);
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
        let eventType = e.getEventType();
        let data = e.getData();
        let selectedModel = this.comp.getSelectedModel();
        if (eventType === 'INSERT_ITEM') {
            selectedModel.setSelectedIndex(data.index);
        } else if (eventType === 'REMOVE_ITEM') {
            let selectedIndex = selectedModel.getSelectedIndex();
            if (selectedIndex === data.index) {
                selectedModel.clearSelection();
                return;
            }

            if (selectedIndex > data.index) {
                selectedIndex--;
                selectedModel.setSelectedIndex(selectedIndex);
            }
        } else if (eventType === 'CLEAR_ITEMS') {
            selectedModel.clearSelection();
        } else if (eventType === 'SET_SELECT') {
            this.bindSelectedPlugin(data.index, {activateDeferred: true});

        } else if (eventType === 'REMOVE_SELECT') {

        } else if (eventType === 'ADDED_DISABLED') {

        } else if (eventType === 'REMOVE_DISABLED') {

        }

    }

    clearCurrentContainer() {
        if (this.currentContainer == null) {
            return false;
        }

        this.currentContainer = this.comp.getPluginEmbedding().clearPluginContainer(this.currentContainer);
        return true;
    }

    bindSelectedPlugin(index, {activateDeferred = true} = {}) {
        this.clearCurrentContainer();

        if (!Number.isInteger(index) || index < 0) {
            return false;
        }

        let model = this.comp.getModel();
        let item = model != null && typeof model.getItemAt === "function"
            ? model.getItemAt(index)
            : null;
        let pluginName = item != null ? item.name : null;
        if (typeof pluginName !== "string" || pluginName.length < 1) {
            return false;
        }

        let binding = this.comp.getPluginEmbedding().bindPlugin(pluginName, {
            activateDeferred: activateDeferred,
            currentContainer: this.currentContainer
        });
        if (binding == null || binding.bound !== true) {
            return false;
        }

        this.currentContainer = binding.container;
        return true;
    }

    handlePluginRegistered(pluginName) {
        if (typeof pluginName !== "string" || pluginName.length < 1) {
            return false;
        }

        let selectedModel = this.comp.getSelectedModel();
        let selectedIndex = selectedModel != null && typeof selectedModel.getSelectedIndex === "function"
            ? selectedModel.getSelectedIndex()
            : -1;
        if (selectedIndex < 0) {
            return false;
        }

        let model = this.comp.getModel();
        let item = model != null && typeof model.getItemAt === "function"
            ? model.getItemAt(selectedIndex)
            : null;
        if (item == null || item.name !== pluginName) {
            return false;
        }

        return this.bindSelectedPlugin(selectedIndex, {activateDeferred: false});
    }
}
