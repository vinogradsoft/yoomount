import TabUI from "./ui/TabUI";
import Tool from "./Tool";
import PropertyEvent from "./event/PropertyEvent";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "../dnd/DnDConstants";

export default class Tab extends Tool {

    constructor() {
        super();
        this.closable = true;
        this.dirty = false;
        this.contextData = {};
    }

    init() {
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

    isDnDSourceEnabled() {
        return true;
    }

    createDnDSourceSpec() {
        let tab = this;
        return {
            id: "tab:" + tab.getId(),
            type: DND_CONTENT_TYPES.TAB_CONTEXT,
            feedbackLabel() {
                let label = typeof tab.getLabel === "function" ? tab.getLabel() : null;
                if (typeof label === "string" && label.length > 0) {
                    return "Tab: " + label;
                }
                return "Tab";
            },
            allowedEffects: [DND_EFFECTS.MOVE],
            createPayload() {
                return {
                    type: DND_CONTENT_TYPES.TAB_CONTEXT,
                    data: {
                        contextId: tab.getId(),
                        label: tab.getLabel()
                    }
                };
            }
        };
    }

}
