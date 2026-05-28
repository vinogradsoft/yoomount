import ModelEvent from "./event/ModelEvent";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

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

export const LIST_DISPLAY_MODE_LIST = "list";
export const LIST_DISPLAY_MODE_DROPDOWN = "dropdown";

export function normalizeListDisplayMode(value) {
    return value === LIST_DISPLAY_MODE_DROPDOWN
        ? LIST_DISPLAY_MODE_DROPDOWN
        : LIST_DISPLAY_MODE_LIST;
}

export function normalizeListItemId(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function normalizeListItemMovePosition(value) {
    return value === "after" ? "after" : "before";
}

export function normalizeListInsertIndex(index, count) {
    return Number.isInteger(index) && index >= 0 && index <= count
        ? index
        : null;
}

export function normalizeListItem(input = null, index = 0) {
    let source = typeof input === "string"
        ? {
            id: input,
            label: input
        }
        : input;

    if (source == null || typeof source !== "object" || Array.isArray(source)) {
        return null;
    }

    let id = normalizeListItemId(source.id) || "item-" + index;
    let label = normalizeListItemId(source.label)
        || normalizeListItemId(source.title)
        || id;
    let item = {
        id: id,
        label: label
    };

    let icon = normalizeListItemId(source.icon);
    if (icon != null) {
        item.icon = icon;
    }
    if (source.disabled === true) {
        item.disabled = true;
    }
    if (hasOwn(source, "value")) {
        item.value = cloneConfigValue(source.value);
    }
    if (hasOwn(source, "data")) {
        item.data = cloneConfigValue(source.data);
    }

    return item;
}

export function normalizeListItemPatch(patch = null) {
    if (!isPlainObject(patch)) {
        return null;
    }
    if (hasOwn(patch, "id")) {
        return null;
    }

    let result = {};
    if (hasOwn(patch, "label")) {
        result.label = normalizeListItemId(patch.label);
    } else if (hasOwn(patch, "title")) {
        result.label = normalizeListItemId(patch.title);
    }
    if (hasOwn(patch, "icon")) {
        result.icon = normalizeListItemId(patch.icon);
    }
    if (hasOwn(patch, "disabled")) {
        result.disabled = patch.disabled === true;
    }
    if (hasOwn(patch, "value")) {
        result.value = cloneConfigValue(patch.value);
    }
    if (hasOwn(patch, "data")) {
        result.data = cloneConfigValue(patch.data);
    }

    return Object.keys(result).length > 0 ? result : null;
}

function applyListItemPatch(item, patch) {
    let updated = createListItemStateConfig(item);
    if (updated == null) {
        return null;
    }

    if (hasOwn(patch, "label")) {
        let label = normalizeListItemId(patch.label);
        updated.label = label != null ? label : updated.id;
    }
    if (hasOwn(patch, "icon")) {
        let icon = normalizeListItemId(patch.icon);
        if (icon != null) {
            updated.icon = icon;
        } else {
            delete updated.icon;
        }
    }
    if (hasOwn(patch, "disabled")) {
        if (patch.disabled === true) {
            updated.disabled = true;
        } else {
            delete updated.disabled;
        }
    }
    if (hasOwn(patch, "value")) {
        updated.value = cloneConfigValue(patch.value);
    }
    if (hasOwn(patch, "data")) {
        updated.data = cloneConfigValue(patch.data);
    }

    return updated;
}

export function normalizeListItems(items = []) {
    if (!Array.isArray(items)) {
        return [];
    }

    let ids = new Set();
    let result = [];
    for (let i = 0; i < items.length; i++) {
        let item = normalizeListItem(items[i], i);
        if (item == null) {
            continue;
        }
        if (ids.has(item.id)) {
            throw new Error('List item id "' + item.id + '" must be unique');
        }
        ids.add(item.id);
        result.push(item);
    }
    return result;
}

export function createListItemStateConfig(item = null) {
    if (item == null || typeof item !== "object") {
        return null;
    }

    let id = normalizeListItemId(item.id);
    if (id == null) {
        return null;
    }

    let result = {
        id: id
    };
    let label = normalizeListItemId(item.label);
    if (label != null) {
        result.label = label;
    }
    let icon = normalizeListItemId(item.icon);
    if (icon != null) {
        result.icon = icon;
    }
    if (item.disabled === true) {
        result.disabled = true;
    }
    if (hasOwn(item, "value")) {
        result.value = cloneConfigValue(item.value);
    }
    if (hasOwn(item, "data")) {
        result.data = cloneConfigValue(item.data);
    }

    return result;
}

export function createListItemDescriptor(item = null, selectedId = null) {
    let state = createListItemStateConfig(item);
    if (state == null) {
        return null;
    }

    return Object.assign(state, {
        selected: state.id === selectedId,
        disabled: item != null && item.disabled === true
    });
}

export default class ListModel {

    constructor(items = []) {
        this.stateChangeListeners = new Map();
        this.items = [];
        this.selectedId = null;
        this.setItems(items, {silent: true});
    }

    addStateChangedListener(listener) {
        if (listener == null) {
            return false;
        }
        this.stateChangeListeners.set(listener, listener);
        return true;
    }

    removeStateChangedListener(listener) {
        return this.stateChangeListeners.delete(listener);
    }

    fireStateChanged(data, type) {
        let event = new ModelEvent(this, data, type);
        for (let [key, listener] of this.stateChangeListeners) {
            if (listener != null && typeof listener.stateChanged === "function") {
                listener.stateChanged(event);
            }
        }
    }

    getItems() {
        return this.items.map((item) => createListItemStateConfig(item)).filter((item) => item != null);
    }

    getCount() {
        return this.items.length;
    }

    getItemAt(index) {
        return Number.isInteger(index) && index >= 0 && index < this.items.length
            ? this.items[index]
            : null;
    }

    getItemById(itemId) {
        let index = this.getIndexOfId(itemId);
        return index === -1 ? null : this.items[index];
    }

    getIndexOfId(itemId) {
        if (typeof itemId !== "string" || itemId.length < 1) {
            return -1;
        }
        return this.items.findIndex((item) => item.id === itemId);
    }

    setItems(items = [], {silent = false} = {}) {
        let normalized = normalizeListItems(items);
        let oldItems = this.items;
        let oldSelectedId = this.selectedId;

        this.items = normalized;
        if (this.selectedId != null && this.getIndexOfId(this.selectedId) === -1) {
            this.selectedId = null;
        }

        if (silent !== true) {
            this.fireStateChanged({
                oldItems: oldItems,
                items: this.items,
                oldSelectedId: oldSelectedId,
                selectedId: this.selectedId
            }, "SET_ITEMS");
        }
        return true;
    }

    addItem(item) {
        return this.insertItem(this.items.length, item);
    }

    insertItem(index, item) {
        let insertIndex = normalizeListInsertIndex(index, this.items.length);
        if (insertIndex == null) {
            return false;
        }

        let normalized = normalizeListItem(item, insertIndex);
        if (normalized == null || this.getIndexOfId(normalized.id) !== -1) {
            return false;
        }

        this.items.splice(insertIndex, 0, normalized);
        this.fireStateChanged({
            inserted: normalized,
            index: insertIndex
        }, "INSERT_ITEM");
        return true;
    }

    removeItemAt(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.items.length) {
            return false;
        }

        let removed = this.items.splice(index, 1)[0];
        let oldSelectedId = this.selectedId;
        if (removed != null && removed.id === this.selectedId) {
            this.selectedId = null;
        }

        this.fireStateChanged({
            removed: removed,
            index: index,
            oldSelectedId: oldSelectedId,
            selectedId: this.selectedId
        }, "REMOVE_ITEM");
        return true;
    }

    removeItemById(itemId) {
        let index = this.getIndexOfId(itemId);
        return index !== -1 && this.removeItemAt(index);
    }

    updateItemById(itemId, patch = null) {
        let index = this.getIndexOfId(itemId);
        let normalizedPatch = normalizeListItemPatch(patch);
        if (index === -1 || normalizedPatch == null) {
            return false;
        }

        let oldItem = this.items[index];
        let updated = applyListItemPatch(oldItem, normalizedPatch);
        if (updated == null) {
            return false;
        }

        let oldSelectedId = this.selectedId;
        if (updated.disabled === true && updated.id === this.selectedId) {
            this.selectedId = null;
        }

        this.items.splice(index, 1, updated);
        this.fireStateChanged({
            oldItem: oldItem,
            item: updated,
            index: index,
            patch: normalizedPatch,
            oldSelectedId: oldSelectedId,
            selectedId: this.selectedId
        }, "UPDATE_ITEM");
        return true;
    }

    moveItemById(sourceId, targetId, position = "before") {
        let sourceIndex = this.getIndexOfId(sourceId);
        let targetIndex = this.getIndexOfId(targetId);
        if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) {
            return false;
        }

        let normalizedPosition = normalizeListItemMovePosition(position);
        let destinationIndex = normalizedPosition === "after" ? targetIndex + 1 : targetIndex;
        if (sourceIndex < destinationIndex) {
            destinationIndex -= 1;
        }

        if (destinationIndex < 0 || destinationIndex >= this.items.length) {
            return false;
        }
        if (destinationIndex === sourceIndex) {
            return true;
        }

        let moved = this.items.splice(sourceIndex, 1)[0];
        this.items.splice(destinationIndex, 0, moved);
        this.fireStateChanged({
            item: moved,
            sourceIndex: sourceIndex,
            targetIndex: targetIndex,
            destinationIndex: destinationIndex,
            position: normalizedPosition
        }, "MOVE_ITEM");
        return true;
    }

    selectItemById(itemId) {
        let item = this.getItemById(itemId);
        if (item == null || item.disabled === true) {
            return false;
        }
        if (this.selectedId === item.id) {
            return false;
        }

        let oldSelectedId = this.selectedId;
        this.selectedId = item.id;
        this.fireStateChanged({
            oldSelectedId: oldSelectedId,
            selectedId: this.selectedId
        }, "SELECT_ITEM");
        return true;
    }

    clearSelection() {
        if (this.selectedId == null) {
            return false;
        }

        let oldSelectedId = this.selectedId;
        this.selectedId = null;
        this.fireStateChanged({
            oldSelectedId: oldSelectedId,
            selectedId: null
        }, "CLEAR_SELECTION");
        return true;
    }

    getSelectedItemId() {
        return this.selectedId;
    }
}
