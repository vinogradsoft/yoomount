import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import HorizontalDndItemUI from "./ui/HorizontalDndItemUI";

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

export default class HorizontalDndItem extends Container {

    constructor(data = {}) {
        super();
        this.name = "HorizontalDndItem";
        this.label = resolveString(data.label) || "Item";
        this.setUI(HorizontalDndItemUI.createUi(this));
    }

    getName() {
        return this.name;
    }

    getLabel() {
        return this.label;
    }

    setLabel(label) {
        let normalized = resolveString(label) || "";
        let oldValue = this.label;
        if (oldValue === normalized) {
            return false;
        }

        this.label = normalized;
        let event = new PropertyEvent(this, "LABEL_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    applyStateConfig(state = null) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        let id = resolveString(state.id);
        if (id != null) {
            this.setId(id);
        }

        if (Object.prototype.hasOwnProperty.call(state, "label")) {
            this.setLabel(state.label);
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

    toConfig() {
        let env = super.toConfig();
        let state = {};
        if (resolveString(this.getLabel()) != null) {
            state.label = this.getLabel();
        }
        if (Object.keys(state).length > 0) {
            env.state = state;
        }
        return env;
    }

}
