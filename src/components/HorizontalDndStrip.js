import Container from "./Container";
import HorizontalDndItem from "./HorizontalDndItem";
import HorizontalDndStripUI from "./ui/HorizontalDndStripUI";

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

function resolveStateConfig(input = null) {
    return input != null && typeof input === "object" && input.state != null && typeof input.state === "object"
        ? input.state
        : null;
}

function createItemStateConfig(item) {
    let result = {};
    let id = item != null && typeof item.getId === "function"
        ? resolveString(item.getId())
        : null;
    let label = item != null && typeof item.getLabel === "function"
        ? resolveString(item.getLabel())
        : null;

    if (id != null) {
        result.id = id;
    }
    if (label != null) {
        result.label = label;
    }

    return Object.keys(result).length > 0 ? result : null;
}

export default class HorizontalDndStrip extends Container {

    constructor(data = {}) {
        super();
        this.name = "HorizontalDndStrip";
        this.setUI(HorizontalDndStripUI.createUi(this));
        this.applyStateConfig(data);
    }

    getName() {
        return this.name;
    }

    add(item) {
        return this.insertItem(item);
    }

    addTo(role, item) {
        return item instanceof HorizontalDndItem
            ? super.addTo(role || "items", item)
            : null;
    }

    insertItem(item, index = null) {
        if (!(item instanceof HorizontalDndItem)) {
            return null;
        }
        return super.insertChild(item, "items", index);
    }

    getItems() {
        return this.components.filter((component) => component instanceof HorizontalDndItem);
    }

    getItem(index) {
        let items = this.getItems();
        if (!Number.isInteger(index) || index < 0 || index >= items.length) {
            return null;
        }
        return items[index];
    }

    getItemIndexById(itemId) {
        if (typeof itemId !== "string" || itemId.length < 1) {
            return -1;
        }

        return this.getItems().findIndex((item) => item.getId() === itemId);
    }

    moveItemToIndex(itemId, index) {
        let sourceIndex = this.getItemIndexById(itemId);
        if (sourceIndex === -1 || !Number.isInteger(index)) {
            return false;
        }

        let items = this.getItems();
        if (index < 0 || index >= items.length) {
            return false;
        }

        return this._moveItemToIndex(sourceIndex, index);
    }

    _moveItemToIndex(fromIndex, toIndex) {
        if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) {
            return false;
        }

        let items = this.getItems();
        if (fromIndex < 0 || fromIndex >= items.length || toIndex < 0 || toIndex >= items.length) {
            return false;
        }

        if (fromIndex === toIndex) {
            return true;
        }

        let moved = items.splice(fromIndex, 1)[0];
        items.splice(toIndex, 0, moved);

        let nonItems = this.components.filter((component) => !(component instanceof HorizontalDndItem));
        this.components = items.concat(nonItems);
        this.transform(this);
        return true;
    }

    clearItems() {
        let items = this.getItems().slice();
        for (let i = 0; i < items.length; i++) {
            this.removeComponent(items[i]);
        }
        return true;
    }

    replaceItemsFromState(itemConfigs = []) {
        this.clearItems();

        for (let i = 0; i < itemConfigs.length; i++) {
            let config = cloneConfigValue(itemConfigs[i]);
            if (config == null || typeof config !== "object") {
                continue;
            }

            let item = new HorizontalDndItem({
                label: resolveString(config.label) || "Item"
            });
            let id = resolveString(config.id);
            if (id != null) {
                item.setId(id);
            }
            this.add(item);
        }

        return true;
    }

    applyStateConfig(state = null) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        if (Array.isArray(state.items)) {
            this.replaceItemsFromState(state.items);
        }

        return true;
    }

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveStateConfig(object));
    }

    getStateEnvironment() {
        let items = this.getItems()
            .map((item) => createItemStateConfig(item))
            .filter(Boolean);
        return items.length > 0 ? {items: items} : null;
    }

    toConfig() {
        let env = super.toConfig();
        let children = this.components
            .filter((component) => !(component instanceof HorizontalDndItem))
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
