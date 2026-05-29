import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import ModalDialogUI from "./ui/ModalDialogUI";
import ModalDialogModel, {
    normalizeModalDialogActionId
} from "./ModalDialogModel";
import {
    createModalDialogIntentJobMessage,
    MODAL_DIALOG_CLOSE,
    MODAL_DIALOG_OPEN,
    MODAL_DIALOG_SET_CONTENT,
    MODAL_DIALOG_TRIGGER_ACTION
} from "./ModalDialogIntentNames";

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

function hasOwn(value, propertyName) {
    return value != null
        && typeof value === "object"
        && Object.prototype.hasOwnProperty.call(value, propertyName);
}

function resolveStateConfig(input = null) {
    return input != null && typeof input === "object" && input.state != null && typeof input.state === "object"
        ? input.state
        : input != null && typeof input === "object"
            ? input
            : null;
}

export default class ModalDialog extends Container {

    constructor(data = {}) {
        super();
        this.name = "ModalDialog";
        this.model = null;
        this.modelHandler = new ModelHandler(this);
        this.addPropertyChangeListener(this.modelHandler);
        this.setUI(ModalDialogUI.createUi(this));
        this.setModel(new ModalDialogModel());
        this.setVisible(false);
        this.applyStateConfig(resolveStateConfig(data));
    }

    getName() {
        return this.name;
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

    setTitle(title) {
        return this.model != null && typeof this.model.setTitle === "function"
            ? this.model.setTitle(title)
            : false;
    }

    getTitle() {
        return this.model != null && typeof this.model.getTitle === "function"
            ? this.model.getTitle()
            : "";
    }

    setMessage(message) {
        return this.model != null && typeof this.model.setMessage === "function"
            ? this.model.setMessage(message)
            : false;
    }

    getMessage() {
        return this.model != null && typeof this.model.getMessage === "function"
            ? this.model.getMessage()
            : "";
    }

    setVariant(variant) {
        return this.model != null && typeof this.model.setVariant === "function"
            ? this.model.setVariant(variant)
            : false;
    }

    getVariant() {
        return this.model != null && typeof this.model.getVariant === "function"
            ? this.model.getVariant()
            : "default";
    }

    setSize(size) {
        return this.model != null && typeof this.model.setSize === "function"
            ? this.model.setSize(size)
            : false;
    }

    getSize() {
        return this.model != null && typeof this.model.getSize === "function"
            ? this.model.getSize()
            : "medium";
    }

    setCloseOnBackdrop(closeOnBackdrop) {
        return this.model != null && typeof this.model.setCloseOnBackdrop === "function"
            ? this.model.setCloseOnBackdrop(closeOnBackdrop)
            : false;
    }

    getCloseOnBackdrop() {
        return this.model != null && typeof this.model.getCloseOnBackdrop === "function"
            ? this.model.getCloseOnBackdrop()
            : true;
    }

    setCloseOnEscape(closeOnEscape) {
        return this.model != null && typeof this.model.setCloseOnEscape === "function"
            ? this.model.setCloseOnEscape(closeOnEscape)
            : false;
    }

    getCloseOnEscape() {
        return this.model != null && typeof this.model.getCloseOnEscape === "function"
            ? this.model.getCloseOnEscape()
            : true;
    }

    setActions(actions = []) {
        return this.model != null && typeof this.model.setActions === "function"
            ? this.model.setActions(actions)
            : false;
    }

    getActionDescriptors() {
        return this.model != null && typeof this.model.getActions === "function"
            ? this.model.getActions()
            : [];
    }

    getActionDescriptor(actionId) {
        return this.model != null && typeof this.model.getAction === "function"
            ? this.model.getAction(actionId)
            : null;
    }

    isOpen() {
        return this.isVisible();
    }

    open(options = null) {
        let changed = false;
        if (options != null && typeof options === "object") {
            changed = this.applyContentConfig(options);
        }
        return this.setVisible(true) || changed || this.isVisible();
    }

    close() {
        return this.isVisible() ? this.setVisible(false) : true;
    }

    toggleOpen() {
        return this.setVisible(!this.isVisible());
    }

    setVisible(visible) {
        let changed = super.setVisible(visible);
        if (changed && this.ui != null && typeof this.ui.transform === "function") {
            this.ui.transform(this);
        }
        return changed;
    }

    triggerAction(actionId) {
        let normalizedActionId = normalizeModalDialogActionId(actionId);
        let action = normalizedActionId == null ? null : this.getActionDescriptor(normalizedActionId);
        if (action == null || action.disabled === true) {
            return false;
        }

        let event = new PropertyEvent(this, "MODAL_DIALOG_ACTION_TRIGGERED", null, action);
        this.contextSupport.getSupport(this).executeEvent(event);
        if (action.closeOnAction !== false) {
            this.close();
        }
        return true;
    }

    applyContentConfig(config = null) {
        if (config == null || typeof config !== "object") {
            return false;
        }

        return this.model != null && typeof this.model.applyStateConfig === "function"
            ? this.model.applyStateConfig(config)
            : false;
    }

    applyStateConfig(state = null) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        let changed = this.applyContentConfig(state);
        if (hasOwn(state, "open")) {
            changed = this.setVisible(state.open === true) || changed;
        } else if (hasOwn(state, "visible")) {
            changed = this.setVisible(state.visible === true) || changed;
        }
        return changed;
    }

    requestOpen(options = null) {
        return this.requestIntent(MODAL_DIALOG_OPEN, options || {}, () => this.open(options));
    }

    requestClose() {
        return this.requestIntent(MODAL_DIALOG_CLOSE, {}, () => this.close());
    }

    requestSetContent(config = null) {
        return this.requestIntent(MODAL_DIALOG_SET_CONTENT, config || {}, () => this.applyContentConfig(config));
    }

    requestTriggerAction(actionId) {
        let normalizedActionId = normalizeModalDialogActionId(actionId);
        if (normalizedActionId == null) {
            return false;
        }
        return this.requestIntent(MODAL_DIALOG_TRIGGER_ACTION, {
            actionId: normalizedActionId
        }, () => this.triggerAction(normalizedActionId));
    }

    requestIntent(name, meta = {}, fallback = null) {
        let sender = typeof this.getSender === "function"
            ? this.getSender()
            : null;
        if (sender == null || typeof sender.sendMessage !== "function") {
            return typeof fallback === "function" ? fallback() : false;
        }

        let target = this.createRuntimeTarget();
        if (target == null) {
            return typeof fallback === "function" ? fallback() : false;
        }

        sender.sendMessage(createModalDialogIntentJobMessage(name, {
            ...cloneConfigValue(meta),
            target: target
        }, {
            room: this.getRuntimeRoom()
        }));
        return true;
    }

    getStateEnvironment() {
        let state = this.model != null && typeof this.model.toStateConfig === "function"
            ? this.model.toStateConfig()
            : {};
        if (this.isOpen()) {
            state.open = true;
        }
        return Object.keys(state).length > 0 ? state : null;
    }

    transform(initiator) {
        if (this.components.length > 0) {
            this.hierarchyManager.buildHierarchy(this.components, initiator);
        }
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
