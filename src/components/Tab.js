import TabUI from "./ui/TabUI";
import Tool from "./Tool";
import PropertyEvent from "./event/PropertyEvent";

export default class Tab extends Tool {

    constructor() {
        super();
        this.closable = true;
        this.dirty = false;
        this.contextData = {};
        this.contextId = null;
    }

    init() {
        this.name = 'Tab';
        this.handler = this.createHandler();
        this.setUI(TabUI.createUi(this));
    }

    setTooltipText(text) {
        this.model.setTooltipText(text);
    }

    getTooltipText() {
        return this.model.getTooltipText();
    }

    setClosable(closable) {
        let normalized = closable !== false;
        if (this.closable === normalized) {
            return;
        }

        let oldValue = this.closable;
        this.closable = normalized;
        let event = new PropertyEvent(this, "CLOSABLE_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    isClosable() {
        return this.closable !== false;
    }

    setDirty(dirty) {
        let normalized = dirty === true;
        if (this.dirty === normalized) {
            return false;
        }

        let oldValue = this.dirty;
        this.dirty = normalized;
        let event = new PropertyEvent(this, "DIRTY_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    isDirty() {
        return this.dirty === true;
    }

    setContextId(contextId) {
        let normalized = typeof contextId === "string" && contextId.length > 0
            ? contextId
            : null;
        if (this.contextId === normalized) {
            return false;
        }

        let oldValue = this.contextId;
        this.contextId = normalized;
        let event = new PropertyEvent(this, "CONTEXT_ID_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getContextId() {
        return this.contextId;
    }

    setContextData(contextData) {
        let normalized = contextData != null && typeof contextData === "object"
            ? Object.assign({}, contextData)
            : {};
        this.contextData = normalized;
        return true;
    }

    getContextData() {
        return this.contextData != null && typeof this.contextData === "object"
            ? Object.assign({}, this.contextData)
            : {};
    }

    updateContextData(patch) {
        if (patch == null || typeof patch !== "object") {
            return false;
        }

        this.contextData = Object.assign({}, this.getContextData(), patch);
        return true;
    }

}
