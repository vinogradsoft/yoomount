import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import ListUI from "./ui/ListUI";
import ListModel, {
    createListItemDescriptor,
    createListItemStateConfig,
    LIST_DISPLAY_MODE_LIST,
    normalizeListDisplayMode,
    normalizeListItemId,
    normalizeListItemMovePosition,
    normalizeListItemPatch
} from "./ListModel";
import {
    createListIntentJobMessage,
    LIST_MOVE_ITEM,
    LIST_SELECT_ITEM,
    LIST_UPDATE_ITEM
} from "./ListIntentNames";

function resolveStateConfig(input = null) {
    if (input != null && typeof input === "object" && input.state != null && typeof input.state === "object") {
        return input.state;
    }
    return input != null && typeof input === "object" ? input : null;
}

function normalizeRenderer(renderer = null) {
    return typeof renderer === "function"
        || (renderer != null && typeof renderer === "object" && typeof renderer.renderItem === "function")
        ? renderer
        : null;
}

export default class List extends Container {

    constructor(data = {}) {
        super();
        this.name = "List";
        this.model = null;
        this.itemRenderer = null;
        this.displayMode = LIST_DISPLAY_MODE_LIST;
        this.setUI(ListUI.createUi(this));
        this.modelHandler = new ModelHandler(this);
        this.addPropertyChangeListener(this.modelHandler);
        this.setModel(new ListModel());
        this.applyStateConfig(resolveStateConfig(data));
    }

    getModel() {
        return this.model;
    }

    setModel(model) {
        if (model == null || typeof model.addStateChangedListener !== "function") {
            return false;
        }

        let oldValue = this.model;
        if (oldValue === model) {
            return false;
        }

        this.model = model;
        let event = new PropertyEvent(this, "MODEL_CHANGED", oldValue, model);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    setItemRenderer(renderer = null) {
        let normalized = normalizeRenderer(renderer);
        if (this.itemRenderer === normalized) {
            return false;
        }

        let oldValue = this.itemRenderer;
        this.itemRenderer = normalized;
        let event = new PropertyEvent(this, "LIST_ITEM_RENDERER_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getItemRenderer() {
        return this.itemRenderer;
    }

    setDisplayMode(displayMode = LIST_DISPLAY_MODE_LIST) {
        let normalized = normalizeListDisplayMode(displayMode);
        if (this.displayMode === normalized) {
            return false;
        }

        let oldValue = this.displayMode;
        this.displayMode = normalized;
        let event = new PropertyEvent(this, "LIST_DISPLAY_MODE_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getDisplayMode() {
        return this.displayMode;
    }

    getItems() {
        let model = this.getModel();
        return model != null && typeof model.getItems === "function"
            ? model.getItems()
            : [];
    }

    setItems(items = []) {
        let model = this.getModel();
        return model != null && typeof model.setItems === "function"
            ? model.setItems(items)
            : false;
    }

    addItem(item) {
        let model = this.getModel();
        return model != null && typeof model.addItem === "function"
            ? model.addItem(item)
            : false;
    }

    insertItemAt(index, item) {
        let model = this.getModel();
        return model != null && typeof model.insertItem === "function"
            ? model.insertItem(index, item)
            : false;
    }

    removeItemAt(index) {
        let model = this.getModel();
        return model != null && typeof model.removeItemAt === "function"
            ? model.removeItemAt(index)
            : false;
    }

    removeItemById(itemId) {
        let model = this.getModel();
        return model != null && typeof model.removeItemById === "function"
            ? model.removeItemById(itemId)
            : false;
    }

    getItemIndexById(itemId) {
        let model = this.getModel();
        return model != null && typeof model.getIndexOfId === "function"
            ? model.getIndexOfId(itemId)
            : -1;
    }

    hasItem(itemId) {
        return this.getItemIndexById(itemId) !== -1;
    }

    updateItemById(itemId, patch = null) {
        let model = this.getModel();
        return model != null && typeof model.updateItemById === "function"
            ? model.updateItemById(itemId, patch)
            : false;
    }

    canUpdateItemById(itemId, patch = null) {
        if (normalizeListItemId(itemId) == null || normalizeListItemPatch(patch) == null) {
            return false;
        }

        let model = this.getModel();
        return model != null
            && typeof model.getIndexOfId === "function"
            && model.getIndexOfId(itemId) !== -1;
    }

    moveItemById(sourceItemId, targetItemId, position = "before") {
        let model = this.getModel();
        return model != null && typeof model.moveItemById === "function"
            ? model.moveItemById(sourceItemId, targetItemId, position)
            : false;
    }

    canMoveItemById(sourceItemId, targetItemId) {
        if (typeof sourceItemId !== "string" || sourceItemId.length < 1
            || typeof targetItemId !== "string" || targetItemId.length < 1) {
            return false;
        }

        let model = this.getModel();
        if (model == null || typeof model.getIndexOfId !== "function") {
            return false;
        }

        let sourceIndex = model.getIndexOfId(sourceItemId);
        let targetIndex = model.getIndexOfId(targetItemId);
        return sourceIndex !== -1 && targetIndex !== -1 && sourceIndex !== targetIndex;
    }

    selectItemById(itemId) {
        let model = this.getModel();
        return model != null && typeof model.selectItemById === "function"
            ? model.selectItemById(itemId)
            : false;
    }

    canSelectItemById(itemId) {
        let descriptor = this.getItemDescriptorById(itemId);
        return descriptor != null && descriptor.disabled !== true;
    }

    clearSelection() {
        let model = this.getModel();
        return model != null && typeof model.clearSelection === "function"
            ? model.clearSelection()
            : false;
    }

    getSelectedItemId() {
        let model = this.getModel();
        return model != null && typeof model.getSelectedItemId === "function"
            ? model.getSelectedItemId()
            : null;
    }

    isItemSelected(itemId) {
        let normalizedItemId = normalizeListItemId(itemId);
        return normalizedItemId != null && this.getSelectedItemId() === normalizedItemId;
    }

    getSelectedItemDescriptor() {
        let selectedItemId = this.getSelectedItemId();
        return selectedItemId == null ? null : this.getItemDescriptorById(selectedItemId);
    }

    getItemDescriptors() {
        let model = this.getModel();
        if (model == null || typeof model.getCount !== "function" || typeof model.getItemAt !== "function") {
            return [];
        }

        let selectedId = this.getSelectedItemId();
        let result = [];
        for (let i = 0; i < model.getCount(); i++) {
            let descriptor = createListItemDescriptor(model.getItemAt(i), selectedId);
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

    requestSelectItem(itemId) {
        if (!this.canSelectItemById(itemId)) {
            return false;
        }

        let sender = typeof this.getSender === "function"
            ? this.getSender()
            : null;
        if (sender == null || typeof sender.sendMessage !== "function") {
            return this.isItemSelected(itemId) || this.selectItemById(itemId);
        }

        let target = this.createRuntimeTarget();
        if (target == null) {
            return this.isItemSelected(itemId) || this.selectItemById(itemId);
        }

        sender.sendMessage(createListIntentJobMessage(LIST_SELECT_ITEM, {
            target: target,
            itemId: itemId
        }, {
            room: this.getRuntimeRoom()
        }));
        return true;
    }

    requestUpdateItem(itemId, patch = null) {
        if (!this.canUpdateItemById(itemId, patch)) {
            return false;
        }

        let normalizedPatch = normalizeListItemPatch(patch);
        let sender = typeof this.getSender === "function"
            ? this.getSender()
            : null;
        if (sender == null || typeof sender.sendMessage !== "function") {
            return this.updateItemById(itemId, normalizedPatch);
        }

        let target = this.createRuntimeTarget();
        if (target == null) {
            return this.updateItemById(itemId, normalizedPatch);
        }

        sender.sendMessage(createListIntentJobMessage(LIST_UPDATE_ITEM, {
            target: target,
            itemId: itemId,
            patch: normalizedPatch
        }, {
            room: this.getRuntimeRoom()
        }));
        return true;
    }

    requestMoveItem(sourceItemId, targetItemId, position = "before") {
        if (!this.canMoveItemById(sourceItemId, targetItemId)) {
            return false;
        }

        let normalizedPosition = normalizeListItemMovePosition(position);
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

        sender.sendMessage(createListIntentJobMessage(LIST_MOVE_ITEM, {
            target: target,
            sourceItemId: sourceItemId,
            targetItemId: targetItemId,
            position: normalizedPosition
        }, {
            room: this.getRuntimeRoom()
        }));
        return true;
    }

    applyStateConfig(state = null) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        if (Object.prototype.hasOwnProperty.call(state, "displayMode")) {
            this.setDisplayMode(state.displayMode);
        }

        if (Array.isArray(state.items)) {
            this.setItems(state.items);
        }

        let selectedItemId = normalizeListItemId(state.selectedItemId);
        if (selectedItemId != null) {
            this.selectItemById(selectedItemId);
        } else if (Object.prototype.hasOwnProperty.call(state, "selectedItemId")) {
            this.clearSelection();
        }
        return true;
    }

    getStateEnvironment() {
        let state = {};
        if (this.getDisplayMode() !== LIST_DISPLAY_MODE_LIST) {
            state.displayMode = this.getDisplayMode();
        }

        let items = this.getItemDescriptors()
            .map((item) => createListItemStateConfig(item))
            .filter((item) => item != null);
        if (items.length > 0) {
            state.items = items;
        }

        let selectedItemId = this.getSelectedItemId();
        if (selectedItemId != null) {
            state.selectedItemId = selectedItemId;
        }

        return Object.keys(state).length > 0 ? state : null;
    }

    transform(initiator) {
        if (this.ui != null && typeof this.ui.transform === "function") {
            this.ui.transform(this);
        }
    }

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveStateConfig(object));
    }

    toConfig() {
        let env = super.toConfig();
        let state = this.getStateEnvironment();
        if (state != null) {
            env.state = state;
        }
        return env;
    }
}

class ModelHandler {

    constructor(component) {
        this.component = component;
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === "MODEL_CHANGED") {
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

    stateChanged(e) {
        this.component.transform(this.component);
    }
}
