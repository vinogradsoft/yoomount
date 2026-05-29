import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    MODAL_DIALOG_CLOSE,
    MODAL_DIALOG_OPEN,
    MODAL_DIALOG_SELECT_CONTENT,
    MODAL_DIALOG_SET_CONTENT,
    MODAL_DIALOG_TRIGGER_ACTION,
    resolveModalDialogIntentDescriptor
} from "../ModalDialogIntentNames";
import {
    normalizeModalDialogActionId,
    normalizeModalDialogContentId
} from "../ModalDialogModel";

export default class ModalDialogTransportAdapter extends ComponentTransportAdapter {

    constructor(component) {
        super(component, {
            markerBase: "MODAL_DIALOG_RUNTIME"
        });
    }

    getSupportedRuntimeProfiles() {
        return ["panel-docked"];
    }

    getDefaultRuntimeProfile() {
        return "panel-docked";
    }

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [MODAL_DIALOG_OPEN]: resolveModalDialogIntentDescriptor(MODAL_DIALOG_OPEN),
                [MODAL_DIALOG_CLOSE]: resolveModalDialogIntentDescriptor(MODAL_DIALOG_CLOSE),
                [MODAL_DIALOG_SET_CONTENT]: resolveModalDialogIntentDescriptor(MODAL_DIALOG_SET_CONTENT),
                [MODAL_DIALOG_SELECT_CONTENT]: resolveModalDialogIntentDescriptor(MODAL_DIALOG_SELECT_CONTENT),
                [MODAL_DIALOG_TRIGGER_ACTION]: resolveModalDialogIntentDescriptor(MODAL_DIALOG_TRIGGER_ACTION)
            },
            publish: {},
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [MODAL_DIALOG_OPEN]: this.acceptOpen.bind(this),
                [MODAL_DIALOG_CLOSE]: this.acceptClose.bind(this),
                [MODAL_DIALOG_SET_CONTENT]: this.acceptSetContent.bind(this),
                [MODAL_DIALOG_SELECT_CONTENT]: this.acceptSelectContent.bind(this),
                [MODAL_DIALOG_TRIGGER_ACTION]: this.acceptTriggerAction.bind(this)
            }
        };
    }

    acceptOpen(event) {
        let component = this.getComponent();
        return component != null && typeof component.open === "function"
            ? component.open(this.resolveIntentMeta(event))
            : false;
    }

    acceptClose(event) {
        let component = this.getComponent();
        if (component == null || typeof component.close !== "function") {
            return false;
        }
        return typeof component.isOpen === "function" && component.isOpen() === false
            ? true
            : component.close();
    }

    acceptSetContent(event) {
        let component = this.getComponent();
        return component != null && typeof component.applyContentConfig === "function"
            ? component.applyContentConfig(this.resolveIntentMeta(event))
            : false;
    }

    acceptSelectContent(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let contentId = normalizeModalDialogContentId(payload != null ? payload.contentId : null);
        if (contentId == null || component == null || typeof component.selectContent !== "function") {
            return false;
        }
        return component.selectContent(contentId);
    }

    acceptTriggerAction(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let actionId = normalizeModalDialogActionId(payload != null ? payload.actionId : null);
        if (actionId == null || component == null || typeof component.triggerAction !== "function") {
            return false;
        }
        return component.triggerAction(actionId);
    }

    resolveIntentMeta(event) {
        return this.resolveMessageMeta(event) || {};
    }
}
