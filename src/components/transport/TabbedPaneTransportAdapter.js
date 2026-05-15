import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    TABBED_PANE_CLOSE_TAB,
    TABBED_PANE_MOVE_TAB,
    TABBED_PANE_SELECT_TAB,
    TABBED_PANE_UPDATE_TAB
} from "../TabbedPaneIntentNames";

function resolveContextIdFromReference(component, reference) {
    return component != null && typeof component.resolveContextId === "function"
        ? component.resolveContextId(reference)
        : null;
}

export default class TabbedPaneTransportAdapter extends ComponentTransportAdapter {

    constructor(component) {
        super(component, {
            markerBase: "TABBED_PANE_RUNTIME",
            includeSubscribe: true
        });
    }

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors();
    }

    getTransportHandlers() {
        return {
            accept: {
                [TABBED_PANE_SELECT_TAB]: this.acceptSelectTab.bind(this),
                [TABBED_PANE_CLOSE_TAB]: this.acceptCloseTab.bind(this),
                [TABBED_PANE_MOVE_TAB]: this.acceptMoveTab.bind(this),
                [TABBED_PANE_UPDATE_TAB]: this.acceptUpdateTab.bind(this)
            },
            subscribe: {}
        };
    }

    acceptSelectTab(event) {
        let component = this.getComponent();
        let contextId = resolveContextIdFromReference(component, this.resolveIntentPayload(event));
        if (contextId == null || component == null) {
            return false;
        }
        return component.selectContext(contextId);
    }

    acceptCloseTab(event) {
        let component = this.getComponent();
        let contextId = resolveContextIdFromReference(component, this.resolveIntentPayload(event));
        if (contextId == null || component == null) {
            return false;
        }
        return component.closeContext(contextId);
    }

    acceptMoveTab(event) {
        let component = this.getComponent();
        if (component == null) {
            return false;
        }

        let payload = this.resolveIntentPayload(event);
        if (payload != null
            && typeof payload.sourceTabId === "string"
            && typeof payload.targetTabId === "string") {
            return component.moveContext(payload.sourceTabId, payload.targetTabId, payload.position);
        }

        let sourceContextId = resolveContextIdFromReference(component, {
            index: payload != null && Number.isInteger(payload.fromIndex) ? payload.fromIndex : -1
        });
        let targetContextId = resolveContextIdFromReference(component, {
            index: payload != null && Number.isInteger(payload.toIndex) ? payload.toIndex : -1
        });
        if (sourceContextId == null || targetContextId == null) {
            return false;
        }

        return component.moveContext(sourceContextId, targetContextId, payload.position);
    }

    acceptUpdateTab(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentPayload(event);
        let patch = payload != null && typeof payload.patch === "object" ? payload.patch : null;
        let contextId = resolveContextIdFromReference(component, payload);
        if (component == null || contextId == null || patch == null) {
            return false;
        }

        return component.updateContext(contextId, patch);
    }

    resolveIntentPayload(event) {
        if (event == null || typeof event !== "object") {
            return {};
        }
        if (event.meta != null && typeof event.meta === "object") {
            return event.meta;
        }
        if (event.payload != null && typeof event.payload === "object") {
            return event.payload;
        }
        return event;
    }
}
