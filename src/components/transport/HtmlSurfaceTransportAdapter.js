import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    HTML_SURFACE_CLEAR_SELECTION,
    HTML_SURFACE_SELECT_NODE,
    HTML_SURFACE_SELECTION_CHANGED,
    resolveHtmlSurfaceCommandDescriptor,
    resolveHtmlSurfaceFactDescriptor
} from "../HtmlSurfaceIntentNames";

export default class HtmlSurfaceTransportAdapter extends ComponentTransportAdapter {

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [HTML_SURFACE_SELECT_NODE]: resolveHtmlSurfaceCommandDescriptor(HTML_SURFACE_SELECT_NODE),
                [HTML_SURFACE_CLEAR_SELECTION]: resolveHtmlSurfaceCommandDescriptor(HTML_SURFACE_CLEAR_SELECTION)
            },
            publish: {
                [HTML_SURFACE_SELECTION_CHANGED]: resolveHtmlSurfaceFactDescriptor(HTML_SURFACE_SELECTION_CHANGED)
            },
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [HTML_SURFACE_SELECT_NODE]: this.acceptSelectNode.bind(this),
                [HTML_SURFACE_CLEAR_SELECTION]: this.acceptClearSelection.bind(this)
            }
        };
    }

    acceptSelectNode(event) {
        let payload = this.resolveIntentMeta(event);
        let nodeId = payload != null && typeof payload.nodeId === "string"
            ? payload.nodeId
            : null;
        if (nodeId == null) {
            return false;
        }

        let component = this.getComponent();
        if (component == null || typeof component.selectNodeById !== "function") {
            return false;
        }
        if (typeof component.getSelectedNodeId === "function" && component.getSelectedNodeId() === nodeId) {
            return true;
        }
        return component.selectNodeById(nodeId);
    }

    acceptClearSelection() {
        let component = this.getComponent();
        if (component == null || typeof component.clearSelection !== "function") {
            return false;
        }
        if (typeof component.getSelectedNodeId === "function" && component.getSelectedNodeId() == null) {
            return true;
        }
        return component.clearSelection();
    }

    resolveIntentMeta(event) {
        return this.resolveMessageMeta(event) || {};
    }
}
