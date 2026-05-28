import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    resolveTreeIntentDescriptor,
    TREE_SELECT_NODE,
    TREE_TOGGLE_NODE,
    TREE_UPDATE_NODE
} from "../TreeIntentNames";

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

export default class TreeTransportAdapter extends ComponentTransportAdapter {

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [TREE_SELECT_NODE]: resolveTreeIntentDescriptor(TREE_SELECT_NODE),
                [TREE_TOGGLE_NODE]: resolveTreeIntentDescriptor(TREE_TOGGLE_NODE),
                [TREE_UPDATE_NODE]: resolveTreeIntentDescriptor(TREE_UPDATE_NODE)
            },
            publish: {},
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [TREE_SELECT_NODE]: this.acceptSelectNode.bind(this),
                [TREE_TOGGLE_NODE]: this.acceptToggleNode.bind(this),
                [TREE_UPDATE_NODE]: this.acceptUpdateNode.bind(this)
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

    acceptToggleNode(event) {
        let payload = this.resolveIntentMeta(event);
        let nodeId = payload != null && typeof payload.nodeId === "string"
            ? payload.nodeId
            : null;
        if (nodeId == null) {
            return false;
        }

        let component = this.getComponent();
        return component != null && typeof component.toggleNodeById === "function"
            ? component.toggleNodeById(nodeId)
            : false;
    }

    acceptUpdateNode(event) {
        let payload = this.resolveIntentMeta(event);
        let nodeId = payload != null && typeof payload.nodeId === "string"
            ? payload.nodeId
            : null;
        let patch = payload != null && isPlainObject(payload.patch)
            ? payload.patch
            : null;
        if (nodeId == null || patch == null) {
            return false;
        }

        let component = this.getComponent();
        return component != null && typeof component.updateNodeById === "function"
            ? component.updateNodeById(nodeId, patch)
            : false;
    }

    resolveIntentMeta(event) {
        return this.resolveMessageMeta(event) || {};
    }
}
