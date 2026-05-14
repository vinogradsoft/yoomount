import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    TABBED_PANE_CLOSE_TAB,
    TABBED_PANE_INTENT_MESSAGE_DESCRIPTORS,
    TABBED_PANE_MOVE_TAB,
    TABBED_PANE_SELECT_TAB,
    TABBED_PANE_UPDATE_TAB
} from "../TabbedPaneIntentNames";

function normalizeNonEmptyString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function resolveTabIdFromReference(tabContainer, reference) {
    if (typeof reference === "string" && reference.length > 0) {
        return reference;
    }

    if (Number.isInteger(reference) && tabContainer != null && typeof tabContainer.getTab === "function") {
        let tab = tabContainer.getTab(reference);
        return tab != null && typeof tab.getId === "function" ? tab.getId() : null;
    }

    if (reference != null && typeof reference === "object") {
        let tabId = normalizeNonEmptyString(reference.tabId) || normalizeNonEmptyString(reference.contextId);
        if (tabId != null) {
            return tabId;
        }

        if (Number.isInteger(reference.index) && tabContainer != null && typeof tabContainer.getTab === "function") {
            let tab = tabContainer.getTab(reference.index);
            return tab != null && typeof tab.getId === "function" ? tab.getId() : null;
        }
    }

    return null;
}

export default class TabbedPaneTransportAdapter extends ComponentTransportAdapter {

    constructor(component) {
        super(component, {
            markerBase: "TABBED_PANE_RUNTIME",
            includeSubscribe: true
        });
    }

    getTransportMessageDescriptors() {
        let room = this.getRuntimeRoom();
        let accept = {};
        for (let messageName of Object.getOwnPropertyNames(TABBED_PANE_INTENT_MESSAGE_DESCRIPTORS)) {
            accept[messageName] = {
                ...TABBED_PANE_INTENT_MESSAGE_DESCRIPTORS[messageName],
                room: room || TABBED_PANE_INTENT_MESSAGE_DESCRIPTORS[messageName].room
            };
        }

        return this.resolveRuntimeTransportMessageDescriptors({
            accept: accept,
            publish: {},
            subscribe: {}
        });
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
        let contextId = resolveTabIdFromReference(
            component != null && typeof component.getTabContainer === "function" ? component.getTabContainer() : null,
            this.resolveIntentPayload(event)
        );
        if (contextId == null || component == null) {
            return false;
        }
        return component.selectContext(contextId);
    }

    acceptCloseTab(event) {
        let component = this.getComponent();
        let contextId = resolveTabIdFromReference(
            component != null && typeof component.getTabContainer === "function" ? component.getTabContainer() : null,
            this.resolveIntentPayload(event)
        );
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

        let tabContainer = typeof component.getTabContainer === "function"
            ? component.getTabContainer()
            : null;
        let sourceContextId = resolveTabIdFromReference(tabContainer, {
            index: payload != null && Number.isInteger(payload.fromIndex) ? payload.fromIndex : -1
        });
        let targetContextId = resolveTabIdFromReference(tabContainer, {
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
        let contextId = resolveTabIdFromReference(
            component != null && typeof component.getTabContainer === "function" ? component.getTabContainer() : null,
            payload
        );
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
