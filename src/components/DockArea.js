import Container from "./Container";
import DockAreaUI from "./ui/DockAreaUI";
import PropertyEvent from "./event/PropertyEvent";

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

function normalizeDockAreaPosition(value) {
    return value === "right" ? "right" : "left";
}

export default class DockArea extends Container {

    constructor(data = {}) {
        super();
        this.name = "DockArea";
        this.position = normalizeDockAreaPosition(data.position);
        this.setUI(DockAreaUI.createUi(this));
        this.applyStateConfig(data);
    }

    getName() {
        return this.name;
    }

    setPosition(position) {
        let normalized = normalizeDockAreaPosition(position);
        let oldValue = this.position;
        if (oldValue === normalized) {
            return false;
        }

        this.position = normalized;
        let event = new PropertyEvent(this, "DOCK_AREA_POSITION_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        this.syncItemPositions();
        return true;
    }

    getPosition() {
        return this.position;
    }

    add(component) {
        return this.insertItem(component);
    }

    addTo(role, component) {
        return this.insertItem(component, null);
    }

    insertItem(component, index = null) {
        if (component == null) {
            return null;
        }
        this.syncItemPosition(component);
        return super.insertChild(component, "items", index);
    }

    getItems() {
        return this.getChildrenInRole("items");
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
        return this.getItems().findIndex((item) => {
            return item != null && typeof item.getId === "function" && item.getId() === itemId;
        });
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

        let item = items[sourceIndex];
        if (!this.moveChildToRoleIndex(item, "items", index)) {
            return false;
        }
        this.transform(this);
        return true;
    }

    transferItemToDockArea(component, targetDockArea, index) {
        if (!(targetDockArea instanceof DockArea)
            || component == null
            || typeof component.getParent !== "function"
            || component.getParent() !== this
            || !Number.isInteger(index)) {
            return false;
        }

        if (targetDockArea === this) {
            return typeof component.getId === "function"
                ? this.moveItemToIndex(component.getId(), index)
                : false;
        }

        let moved = this.moveChildToContainerRoleIndex(component, targetDockArea, "items", index);
        if (moved !== true) {
            return false;
        }

        targetDockArea.syncItemPosition(component);
        this.transform(this);
        targetDockArea.transform(targetDockArea);
        return true;
    }

    syncItemPosition(component) {
        if (component != null && typeof component.setPosition === "function") {
            component.setPosition(this.getPosition());
            return true;
        }
        return false;
    }

    syncItemPositions() {
        let items = this.getItems();
        for (let i = 0; i < items.length; i++) {
            this.syncItemPosition(items[i]);
        }
        return true;
    }

    applyStateConfig(state = null) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        let position = resolveString(state.position);
        if (position != null) {
            this.setPosition(position);
        }
        return true;
    }

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveStateConfig(object));
        this.syncItemPositions();
    }

    getStateEnvironment() {
        return {
            position: this.getPosition()
        };
    }

    toConfig() {
        let env = super.toConfig();
        env.state = this.getStateEnvironment();
        return env;
    }

}
