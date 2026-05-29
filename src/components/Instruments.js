import Panel from "./Panel";
import SelectedInstrumentsModel from "./SelectedInstrumentsModel";
import InstrumentsUI from "./ui/InstrumentsUI";
import PropertyEvent from "./event/PropertyEvent";
import Tool from "./Tool";
import PluginEmbeddingSupport from "./PluginEmbeddingSupport";
import DefaultInstrumentsModel from "./DefaultInstrumentsModel";
import {
    assertHostedPluginRefUsesTarget,
    createHostedPluginRefKey,
    isSameHostedPluginRef,
    normalizeHostedPluginRef,
    resolveHostedPluginLabel
} from "./HostedPluginReference";
import {
    createInstrumentsIntentJobMessage,
    INSTRUMENTS_MOVE_ITEM,
    INSTRUMENTS_SELECT_ITEM
} from "./InstrumentsIntentNames";

function cloneConfigValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneConfigValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneConfigValue(value[key]);
        }
        return result;
    }

    return value;
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolveCommandConfig(item = null) {
    return item != null
    && typeof item === "object"
    && item.command != null
    && typeof item.command === "object"
    && !Array.isArray(item.command)
        ? item.command
        : null;
}

function isCommandItem(item = null) {
    return resolveCommandConfig(item) != null;
}

function resolveStateConfig(input = null) {
    return input != null && typeof input === "object" && input.state != null && typeof input.state === "object"
        ? input.state
        : null;
}

function resolveItemTarget(item = null) {
    if (item == null || typeof item !== "object") {
        return null;
    }

    return normalizeHostedPluginRef(item.target);
}

function normalizeStateItem(input = null, index = 0) {
    assertHostedPluginRefUsesTarget(input, "Instrument item target identity must be declared in target");

    let target = normalizeHostedPluginRef(input != null ? input.target : null);
    let command = resolveCommandConfig(input);
    if (target == null && command == null) {
        return null;
    }

    let item = {
        id: resolveString(input != null ? input.id : null) || "tool-" + index,
        name: target != null ? target.pluginId : resolveString(input != null ? input.name : null)
    };
    if (target != null) {
        item.target = cloneConfigValue(target);
    }
    if (command != null) {
        item.command = cloneConfigValue(command);
    }
    let label = resolveString(input != null ? input.label : null);
    if (label != null) {
        item.label = label;
    }
    let icon = resolveString(input != null ? input.icon : null);
    if (icon != null) {
        item.icon = icon;
    }
    return item;
}

function createItemStateConfig(item = null) {
    let target = resolveItemTarget(item);
    let command = resolveCommandConfig(item);
    if (target == null && command == null) {
        return null;
    }

    let result = {};
    if (target != null) {
        result.target = cloneConfigValue(target);
    }
    if (command != null) {
        result.command = cloneConfigValue(command);
    }
    let id = resolveString(item != null ? item.id : null);
    if (id != null) {
        result.id = id;
    }
    let name = command != null ? resolveString(item != null ? item.name : null) : null;
    if (name != null) {
        result.name = name;
    }
    let label = resolveString(item != null ? item.label : null);
    if (label != null) {
        result.label = label;
    }
    let icon = resolveString(item != null ? item.icon : null);
    if (icon != null) {
        result.icon = icon;
    }
    return result;
}

function createItemDescriptor(item = null, index = -1, component = null) {
    if (item == null || typeof item !== "object") {
        return null;
    }

    let target = resolveItemTarget(item);
    let command = resolveCommandConfig(item);
    let itemId = resolveString(item.id);
    let descriptor = {
        id: itemId,
        name: command != null
            ? resolveString(item.name) || resolveString(item.label)
            : target != null ? target.pluginId : resolveString(item.name),
        target: target != null ? cloneConfigValue(target) : null,
        command: command != null ? cloneConfigValue(command) : null,
        label: resolveString(item.label),
        icon: resolveString(item.icon),
        selected: component != null && typeof component.getSelected === "function"
            ? command == null && component.getSelected() === index
            : false,
        disabled: component != null && itemId != null && typeof component.isDisabled === "function"
            ? component.isDisabled(itemId)
            : false
    };

    return descriptor;
}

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
        this.commandExecutor = null;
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

    setCommandExecutor(commandExecutor = null) {
        this.commandExecutor = commandExecutor != null && typeof commandExecutor.executeInstrumentCommand === "function"
            ? commandExecutor
            : null;
        return this.commandExecutor;
    }

    getCommandExecutor() {
        return this.commandExecutor;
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

    canMoveItemById(sourceId, targetId) {
        if (typeof sourceId !== "string" || sourceId.length < 1
            || typeof targetId !== "string" || targetId.length < 1) {
            return false;
        }

        let model = this.getModel();
        if (model == null || typeof model.getIndexOfId !== "function") {
            return false;
        }

        let sourceIndex = model.getIndexOfId(sourceId);
        let targetIndex = model.getIndexOfId(targetId);
        return sourceIndex !== -1 && targetIndex !== -1 && sourceIndex !== targetIndex;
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

    getItemDescriptors() {
        let model = this.getModel();
        if (model == null || typeof model.getCount !== "function" || typeof model.getItemAt !== "function") {
            return [];
        }

        let result = [];
        let count = model.getCount();
        for (let i = 0; i < count; i++) {
            let descriptor = createItemDescriptor(model.getItemAt(i), i, this);
            if (descriptor != null) {
                result.push(descriptor);
            }
        }
        return result;
    }

    getItemDescriptorById(itemId) {
        if (typeof itemId !== "string" || itemId.length < 1) {
            return null;
        }

        let descriptors = this.getItemDescriptors();
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i].id === itemId) {
                return descriptors[i];
            }
        }
        return null;
    }

    getItemDescriptorByPluginRef(pluginRef) {
        let target = normalizeHostedPluginRef(pluginRef);
        if (target == null) {
            return null;
        }

        let descriptors = this.getItemDescriptors();
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i].command == null && isSameHostedPluginRef(descriptors[i].target, target)) {
                return descriptors[i];
            }
        }
        return null;
    }

    getSelectedItemDescriptor() {
        let index = this.getSelected();
        let model = this.getModel();
        let item = model != null && typeof model.getItemAt === "function"
            ? model.getItemAt(index)
            : null;
        return createItemDescriptor(item, index, this);
    }

    getActivePluginBindingDescriptor() {
        let selected = this.getSelectedItemDescriptor();
        let container = this.modelHandler != null && typeof this.modelHandler.getCurrentContainer === "function"
            ? this.modelHandler.getCurrentContainer()
            : null;
        let plugin = container != null && typeof container.getPlugin === "function"
            ? container.getPlugin()
            : null;
        let runtimeProfile = container != null && typeof container.getRuntimeProfile === "function"
            ? container.getRuntimeProfile()
            : null;
        let pluginName = plugin != null && typeof plugin.getName === "function"
            ? plugin.getName()
            : null;

        return {
            itemId: selected != null ? selected.id : null,
            target: selected != null && selected.target != null ? cloneConfigValue(selected.target) : null,
            bound: plugin != null,
            pluginName: pluginName,
            runtimeProfile: runtimeProfile
        };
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

    requestSelectItem(itemId) {
        if (typeof itemId !== "string" || itemId.length < 1) {
            return false;
        }

        if (this.hasItemCommand(itemId)) {
            return this.requestExecuteItemCommand(itemId);
        }

        let sender = typeof this.getSender === "function"
            ? this.getSender()
            : null;
        if (sender == null || typeof sender.sendMessage !== "function") {
            return this.getSelectedItemId() === itemId || this.selectItemById(itemId);
        }

        let target = this.createRuntimeTarget();
        if (target == null) {
            return this.getSelectedItemId() === itemId || this.selectItemById(itemId);
        }

        sender.sendMessage(createInstrumentsIntentJobMessage(INSTRUMENTS_SELECT_ITEM, {
            target: target,
            itemId: itemId
        }, {
            room: this.getRuntimeRoom()
        }));
        return true;
    }

    hasItemCommand(itemId) {
        return this.getItemCommandSpecById(itemId) != null;
    }

    requestExecuteItemCommand(itemId) {
        if (this.isDisabled(itemId)) {
            return false;
        }

        let commandSpec = this.getItemCommandSpecById(itemId);
        if (commandSpec == null) {
            return false;
        }

        let executor = this.getCommandExecutor();
        if (executor == null || typeof executor.executeInstrumentCommand !== "function") {
            return false;
        }

        return executor.executeInstrumentCommand(commandSpec);
    }

    getItemCommandSpecById(itemId) {
        if (typeof itemId !== "string" || itemId.length < 1) {
            return null;
        }

        let model = this.getModel();
        let index = model != null && typeof model.getIndexOfId === "function"
            ? model.getIndexOfId(itemId)
            : -1;
        if (index === -1 || typeof model.getItemAt !== "function") {
            return null;
        }

        return this.createItemCommandSpec(model.getItemAt(index));
    }

    createItemCommandSpec(item = null) {
        let command = resolveCommandConfig(item);
        if (command == null) {
            return null;
        }

        let target = resolveItemTarget(item);
        let spec = {
            type: "free-command",
            command: cloneConfigValue(command)
        };
        if (target != null) {
            spec.target = cloneConfigValue(target);
        }
        return spec;
    }

    requestMoveItem(sourceItemId, targetItemId, position = "before") {
        if (!this.canMoveItemById(sourceItemId, targetItemId)) {
            return false;
        }

        let normalizedPosition = position === "after" ? "after" : "before";
        let sender = typeof this.getSender === "function"
            ? this.getSender()
            : null;
        if (sender == null || typeof sender.sendMessage !== "function") {
            return this.moveItemById(sourceItemId, targetItemId, normalizedPosition);
        }

        let target = this.createRuntimeTarget();
        if (target == null) {
            return this.moveItemById(sourceItemId, targetItemId, normalizedPosition);
        }

        sender.sendMessage(createInstrumentsIntentJobMessage(INSTRUMENTS_MOVE_ITEM, {
            target: target,
            sourceItemId: sourceItemId,
            targetItemId: targetItemId,
            position: normalizedPosition
        }, {
            room: this.getRuntimeRoom()
        }));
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

    getToolByActionCommand(command) {
        let tools = this.getTools();
        if (tools.length === 0) {
            return null;
        }

        let idx = tools.findIndex((currentValue) => currentValue.getActionCommand() === command);
        return idx === -1 ? null : tools[idx];
    }

    getTools() {
        return this.getChildComponents().filter((component) => component instanceof Tool);
    }

    getToolById(toolId) {
        if (typeof toolId !== "string" || toolId.length < 1) {
            return null;
        }

        let tools = this.getTools();
        for (let i = 0; i < tools.length; i++) {
            if (tools[i].getId() === toolId) {
                return tools[i];
            }
        }
        return null;
    }

    resolveItemPluginRef(item = null) {
        if (item == null || typeof item !== "object") {
            return null;
        }

        if (isCommandItem(item)) {
            return null;
        }

        return normalizeHostedPluginRef(item.target);
    }

    createTool(item = null, index = -1) {
        let tool = new Tool();
        let itemId = item != null ? item.id : null;
        if (typeof itemId === "string" && itemId.length > 0) {
            tool.setId(itemId);
        }

        let command = resolveCommandConfig(item);
        let pluginRef = this.resolveItemPluginRef(item);
        let pluginName = pluginRef != null ? pluginRef.pluginId : null;
        tool.setActionCommand(command != null
            ? itemId
            : createHostedPluginRefKey(pluginRef));

        let presentation = command == null ? this.getPluginEmbedding().getPresentation(pluginRef) : null;
        let title = command != null
            ? resolveString(item != null ? item.label : null) || resolveString(item != null ? item.name : null)
            : presentation != null && typeof presentation.title === "string" && presentation.title.length > 0
                ? presentation.title
                : resolveHostedPluginLabel(pluginRef);
        tool.setLabel(typeof title === "string" ? title : "");
        let icon = command != null
            ? resolveString(item != null ? item.icon : null)
            : presentation != null && typeof presentation.icon === "string" && presentation.icon.length > 0
                ? presentation.icon
                : createFallbackIcon(pluginName);
        tool.setIcon(icon || createFallbackIcon(title));
        tool.setSelected(command == null && index === this.getSelected());
        tool.setEnable(!this.isDisabled(itemId));
        return tool;
    }

    syncToolPresentation(tool, item = null, index = -1) {
        if (!(tool instanceof Tool) || item == null || typeof item !== "object") {
            return false;
        }

        let command = resolveCommandConfig(item);
        let pluginRef = this.resolveItemPluginRef(item);
        let pluginName = pluginRef != null ? pluginRef.pluginId : null;
        let presentation = command == null ? this.getPluginEmbedding().getPresentation(pluginRef) : null;
        let title = command != null
            ? resolveString(item != null ? item.label : null) || resolveString(item != null ? item.name : null)
            : presentation != null && typeof presentation.title === "string" && presentation.title.length > 0
                ? presentation.title
                : resolveHostedPluginLabel(pluginRef);

        tool.setActionCommand(command != null
            ? resolveString(item.id)
            : createHostedPluginRefKey(pluginRef));
        tool.setLabel(typeof title === "string" ? title : "");
        let icon = command != null
            ? resolveString(item != null ? item.icon : null)
            : presentation != null && typeof presentation.icon === "string" && presentation.icon.length > 0
                ? presentation.icon
                : createFallbackIcon(pluginName);
        tool.setIcon(icon || createFallbackIcon(title));
        tool.setSelected(command == null && index === this.getSelected());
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

        for (let i = 0; i < orderedTools.length; i++) {
            let tool = orderedTools[i];
            if (!(tool instanceof Tool) || tool.getParent() !== this) {
                continue;
            }
            this.moveChildToRoleIndex(tool, tool.getRole(), i);
        }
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

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveStateConfig(object));
    }

    applyStateConfig(state = null) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        let position = resolveString(state.position);
        if (position != null) {
            this.setPosition(position);
        }

        if (Array.isArray(state.items)) {
            this.replaceItemsFromState(state.items);
        }

        let selectedModel = this.getSelectedModel();
        if (selectedModel != null && typeof selectedModel.clearDisabled === "function") {
            selectedModel.clearDisabled();
        }

        if (Array.isArray(state.disabledIds)) {
            this.addDisabledIds(state.disabledIds);
        }

        let selectedItemId = resolveString(state.selectedItemId);
        if (selectedItemId != null) {
            this.selectItemById(selectedItemId);
        } else {
            this.clearSelection();
        }

        return true;
    }

    replaceItemsFromState(itemConfigs = []) {
        let model = new DefaultInstrumentsModel();
        for (let i = 0; i < itemConfigs.length; i++) {
            let item = normalizeStateItem(itemConfigs[i], i);
            if (item != null) {
                model.items.push(item);
            }
        }

        this.setModel(model);
        this.clearSelection();
        return true;
    }

    getSelectedItemId() {
        let model = this.getModel();
        let selectedIndex = this.getSelected();
        let item = model != null && typeof model.getItemAt === "function"
            ? model.getItemAt(selectedIndex)
            : null;
        return resolveString(item != null ? item.id : null);
    }

    getStateEnvironment() {
        let state = {};
        let position = resolveString(this.getPosition());
        if (position != null) {
            state.position = position;
        }

        let model = this.getModel();
        let count = model != null && typeof model.getCount === "function"
            ? model.getCount()
            : 0;
        let items = [];
        for (let i = 0; i < count; i++) {
            let item = createItemStateConfig(model.getItemAt(i));
            if (item != null) {
                items.push(item);
            }
        }
        if (items.length > 0) {
            state.items = items;
        }

        let selectedItemId = this.getSelectedItemId();
        if (selectedItemId != null) {
            state.selectedItemId = selectedItemId;
        }

        let disabledIds = this.getDisabledIds();
        if (Array.isArray(disabledIds) && disabledIds.length > 0) {
            state.disabledIds = disabledIds.slice();
        }

        return Object.keys(state).length > 0 ? state : null;
    }

    toConfig() {
        let env = super.toConfig();
        let children = this.getChildComponents()
            .filter((component) => !(component instanceof Tool))
            .map((component) => component.toConfig());
        if (children.length > 0) {
            env.children = children;
        } else {
            delete env.children;
        }

        let state = this.getStateEnvironment();
        if (state != null) {
            env.state = state;
        }
        return env;
    }
}

class ModelHandler {

    constructor(comp) {
        this.comp = comp;
        this.comp.addPropertyChangeListener(this);
        this.currentContainer;
    }

    getCurrentContainer() {
        return this.currentContainer || null;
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
