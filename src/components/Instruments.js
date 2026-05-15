import Panel from "./Panel";
import SelectedInstrumentsModel from "./SelectedInstrumentsModel";
import InstrumentsUI from "./ui/InstrumentsUI";
import PropertyEvent from "./event/PropertyEvent";
import Tool from "./Tool";
import PluginEmbeddingSupport from "./PluginEmbeddingSupport";
import DefaultInstrumentsModel from "./DefaultInstrumentsModel";
import {
    createHostedPluginRefKey,
    isSameHostedPluginRef,
    normalizeHostedPluginRef,
    resolveHostedPluginLabel
} from "./HostedPluginReference";

function createFallbackIcon(pluginName) {
    let label = typeof pluginName === "string" && pluginName.length > 0
        ? pluginName
        : "?";
    return "<div>" + label[0] + "</div>";
}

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

    togglePlugin(pluginRef) {
        let target = normalizeHostedPluginRef(pluginRef);
        if (target == null) {
            return false;
        }

        let idx = typeof this.model.getIndexOfPluginRef === "function"
            ? this.model.getIndexOfPluginRef(target)
            : -1;
        if (idx !== -1) {
            this.model.removeItemAt(idx);
            return true;
        }
        let id = 'cmln-' + this.ui.createId();

        this.addItem({
            id: id,
            name: target.pluginId,
            target: target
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

    removeItemByPluginRef(pluginRef) {
        let idx = typeof this.model.getIndexOfPluginRef === "function"
            ? this.model.getIndexOfPluginRef(pluginRef)
            : -1;
        if (idx === -1) {
            return null;
        }
        this.model.removeItemAt(idx);
    }

    moveItemById(sourceId, targetId, position = "before") {
        let model = this.getModel();
        if (model == null || typeof model.moveItemById !== "function") {
            return false;
        }

        return model.moveItemById(sourceId, targetId, position);
    }

    getItemByPluginRef(pluginRef) {
        let idx = typeof this.model.getIndexOfPluginRef === "function"
            ? this.model.getIndexOfPluginRef(pluginRef)
            : -1;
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
        let tools = this.getTools();
        if (tools.length === 0) {
            return null;
        }

        let idx = tools.findIndex((currentValue) => currentValue.getActionCommand() === command);
        return idx === -1 ? null : tools[idx];
    }

    getTools() {
        return this.components.filter((component) => component instanceof Tool);
    }

    getToolById(toolId) {
        let tool = this.getComponent(toolId);
        return tool instanceof Tool ? tool : null;
    }

    resolveItemPluginRef(item = null) {
        if (item == null || typeof item !== "object") {
            return null;
        }

        return normalizeHostedPluginRef(item.target || {
            pluginId: item.name,
            instanceId: item.instanceId
        });
    }

    createTool(item = null, index = -1) {
        let tool = new Tool();
        let itemId = item != null ? item.id : null;
        if (typeof itemId === "string" && itemId.length > 0) {
            tool.setId(itemId);
        }

        let pluginRef = this.resolveItemPluginRef(item);
        let pluginName = pluginRef != null ? pluginRef.pluginId : null;
        tool.setActionCommand(createHostedPluginRefKey(pluginRef));

        let presentation = this.getPluginEmbedding().getPresentation(pluginRef);
        let title = presentation != null && typeof presentation.title === "string" && presentation.title.length > 0
            ? presentation.title
            : resolveHostedPluginLabel(pluginRef);
        tool.setLabel(typeof title === "string" ? title : "");
        tool.setIcon(presentation != null && typeof presentation.icon === "string" && presentation.icon.length > 0
            ? presentation.icon
            : createFallbackIcon(pluginName));
        tool.setSelected(index === this.getSelected());
        tool.setEnable(!this.isDisabled(itemId));
        return tool;
    }

    syncToolPresentation(tool, item = null, index = -1) {
        if (!(tool instanceof Tool) || item == null || typeof item !== "object") {
            return false;
        }

        let pluginRef = this.resolveItemPluginRef(item);
        let pluginName = pluginRef != null ? pluginRef.pluginId : null;
        let presentation = this.getPluginEmbedding().getPresentation(pluginRef);
        let title = presentation != null && typeof presentation.title === "string" && presentation.title.length > 0
            ? presentation.title
            : resolveHostedPluginLabel(pluginRef);

        tool.setActionCommand(createHostedPluginRefKey(pluginRef));
        tool.setLabel(typeof title === "string" ? title : "");
        tool.setIcon(presentation != null && typeof presentation.icon === "string" && presentation.icon.length > 0
            ? presentation.icon
            : createFallbackIcon(pluginName));
        tool.setSelected(index === this.getSelected());
        tool.setEnable(!this.isDisabled(item != null ? item.id : null));
        return true;
    }

    syncToolsFromModel() {
        let model = this.getModel();
        if (model == null || typeof model.getCount !== "function" || typeof model.getItemAt !== "function") {
            return false;
        }

        let desiredIds = new Set();
        let orderedTools = [];
        let max = model.getCount();
        for (let i = 0; i < max; i++) {
            let item = model.getItemAt(i);
            let itemId = item != null && typeof item.id === "string" && item.id.length > 0 ? item.id : null;
            if (itemId == null) {
                continue;
            }

            desiredIds.add(itemId);
            let tool = this.getToolById(itemId);
            if (!(tool instanceof Tool)) {
                tool = this.createTool(item, i);
                this.add(tool);
            } else {
                this.syncToolPresentation(tool, item, i);
            }

            orderedTools.push(tool);
        }

        let existingTools = this.getTools();
        for (let i = 0; i < existingTools.length; i++) {
            let tool = existingTools[i];
            let toolId = typeof tool.getId === "function" ? tool.getId() : null;
            if (typeof toolId === "string" && desiredIds.has(toolId)) {
                continue;
            }
            this.removeComponent(tool);
        }

        let nonTools = this.components.filter((component) => !(component instanceof Tool));
        this.components = orderedTools.concat(nonTools);
        return true;
    }

    transform(initiator) {
        this.syncToolsFromModel();
        super.transform(initiator);
    }

    handlePluginRegistered(pluginRef) {
        if (this.modelHandler == null || typeof this.modelHandler.handlePluginRegistered !== "function") {
            return false;
        }

        return this.modelHandler.handlePluginRegistered(pluginRef);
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
        } else if (eventType === 'MOVE_ITEM') {
            let selectedIndex = selectedModel.getSelectedIndex();
            if (selectedIndex === data.sourceIndex) {
                selectedModel.setSelectedIndex(data.destinationIndex);
                return;
            }

            if (data.sourceIndex < selectedIndex && selectedIndex <= data.destinationIndex) {
                selectedModel.setSelectedIndex(selectedIndex - 1);
                return;
            }

            if (data.destinationIndex <= selectedIndex && selectedIndex < data.sourceIndex) {
                selectedModel.setSelectedIndex(selectedIndex + 1);
                return;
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
        let pluginRef = this.comp.resolveItemPluginRef(item);
        if (pluginRef == null) {
            return false;
        }

        let binding = this.comp.getPluginEmbedding().bindPlugin(pluginRef, {
            activateDeferred: activateDeferred,
            currentContainer: this.currentContainer
        });
        if (binding == null || binding.bound !== true) {
            return false;
        }

        this.currentContainer = binding.container;
        return true;
    }

    handlePluginRegistered(pluginRef) {
        let target = normalizeHostedPluginRef(pluginRef);
        if (target == null) {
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
        if (!isSameHostedPluginRef(this.comp.resolveItemPluginRef(item), target)) {
            return false;
        }

        return this.bindSelectedPlugin(selectedIndex, {activateDeferred: false});
    }
}
