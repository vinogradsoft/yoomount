import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import TreeUI from "./ui/TreeUI";
import TreeModel, {
    createTreeNodeStateConfig,
    normalizeTreeNodeId,
    normalizeTreeNodePatch
} from "./TreeModel";
import {
    createTreeIntentJobMessage,
    TREE_SELECT_NODE,
    TREE_TOGGLE_NODE,
    TREE_UPDATE_NODE
} from "./TreeIntentNames";

function resolveStateConfig(input = null) {
    if (input != null && typeof input === "object" && input.state != null && typeof input.state === "object") {
        return input.state;
    }
    return input != null && typeof input === "object" ? input : null;
}

function normalizeRenderer(renderer = null) {
    return typeof renderer === "function"
        || (renderer != null && typeof renderer === "object" && typeof renderer.renderNode === "function")
        ? renderer
        : null;
}

export default class Tree extends Container {

    constructor(data = {}) {
        super();
        this.name = "Tree";
        this.model = null;
        this.nodeRenderer = null;
        this.setUI(TreeUI.createUi(this));
        this.modelHandler = new ModelHandler(this);
        this.addPropertyChangeListener(this.modelHandler);
        this.setModel(new TreeModel());
        this.applyStateConfig(resolveStateConfig(data));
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

    setNodeRenderer(renderer = null) {
        let normalized = normalizeRenderer(renderer);
        if (this.nodeRenderer === normalized) {
            return false;
        }

        let oldValue = this.nodeRenderer;
        this.nodeRenderer = normalized;
        let event = new PropertyEvent(this, "TREE_NODE_RENDERER_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getNodeRenderer() {
        return this.nodeRenderer;
    }

    setNodes(nodes = []) {
        let model = this.getModel();
        return model != null && typeof model.setNodes === "function"
            ? model.setNodes(nodes)
            : false;
    }

    addNode(parentId = null, node = null) {
        let model = this.getModel();
        if (model == null || typeof model.addNode !== "function") {
            return false;
        }
        return arguments.length === 1
            ? model.addNode(parentId)
            : model.addNode(parentId, node);
    }

    insertNode(parentId = null, index = 0, node = null) {
        let model = this.getModel();
        return model != null && typeof model.insertNode === "function"
            ? model.insertNode(parentId, index, node)
            : false;
    }

    updateNodeById(nodeId, patch = null) {
        let model = this.getModel();
        return model != null && typeof model.updateNodeById === "function"
            ? model.updateNodeById(nodeId, patch)
            : false;
    }

    canUpdateNodeById(nodeId, patch = null) {
        if (normalizeTreeNodeId(nodeId) == null || normalizeTreeNodePatch(patch) == null) {
            return false;
        }

        let model = this.getModel();
        return model != null
            && typeof model.hasNode === "function"
            && model.hasNode(nodeId);
    }

    hasNode(nodeId) {
        let model = this.getModel();
        return model != null
            && typeof model.hasNode === "function"
            && model.hasNode(nodeId);
    }

    selectNodeById(nodeId) {
        let model = this.getModel();
        return model != null && typeof model.selectNodeById === "function"
            ? model.selectNodeById(nodeId)
            : false;
    }

    canSelectNodeById(nodeId) {
        let descriptor = this.getNodeDescriptorById(nodeId);
        return descriptor != null && descriptor.disabled !== true;
    }

    clearSelection() {
        let model = this.getModel();
        return model != null && typeof model.clearSelection === "function"
            ? model.clearSelection()
            : false;
    }

    getSelectedNodeId() {
        let model = this.getModel();
        return model != null && typeof model.getSelectedNodeId === "function"
            ? model.getSelectedNodeId()
            : null;
    }

    isNodeSelected(nodeId) {
        let normalizedNodeId = normalizeTreeNodeId(nodeId);
        return normalizedNodeId != null && this.getSelectedNodeId() === normalizedNodeId;
    }

    getSelectedNodeDescriptor() {
        let selectedNodeId = this.getSelectedNodeId();
        return selectedNodeId == null ? null : this.getNodeDescriptorById(selectedNodeId);
    }

    expandNodeById(nodeId) {
        let model = this.getModel();
        return model != null && typeof model.setNodeExpandedById === "function"
            ? model.setNodeExpandedById(nodeId, true)
            : false;
    }

    collapseNodeById(nodeId) {
        let model = this.getModel();
        return model != null && typeof model.setNodeExpandedById === "function"
            ? model.setNodeExpandedById(nodeId, false)
            : false;
    }

    toggleNodeById(nodeId) {
        let model = this.getModel();
        return model != null && typeof model.toggleNodeById === "function"
            ? model.toggleNodeById(nodeId)
            : false;
    }

    canToggleNodeById(nodeId) {
        if (normalizeTreeNodeId(nodeId) == null) {
            return false;
        }

        let descriptor = this.getNodeDescriptorById(nodeId);
        return descriptor != null && descriptor.expandable === true;
    }

    getNodes() {
        let model = this.getModel();
        return model != null && typeof model.getNodes === "function"
            ? model.getNodes()
            : [];
    }

    getVisibleNodeDescriptors() {
        let model = this.getModel();
        return model != null && typeof model.getVisibleNodeDescriptors === "function"
            ? model.getVisibleNodeDescriptors()
            : [];
    }

    getNodeDescriptorById(nodeId) {
        if (typeof nodeId !== "string" || nodeId.length < 1) {
            return null;
        }

        let descriptors = this.getVisibleNodeDescriptors();
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i].id === nodeId) {
                return descriptors[i];
            }
        }

        let nodes = this.getNodes();
        let stack = nodes.map((node) => ({
            node: node,
            depth: 0,
            parentId: null
        }));
        while (stack.length > 0) {
            let entry = stack.shift();
            if (entry.node != null && entry.node.id === nodeId) {
                return Object.assign(createTreeNodeStateConfig(entry.node), {
                    selected: entry.node.id === this.getSelectedNodeId(),
                    disabled: entry.node.disabled === true,
                    expanded: entry.node.expanded === true,
                    expandable: Array.isArray(entry.node.children) && entry.node.children.length > 0,
                    depth: entry.depth,
                    parentId: entry.parentId
                });
            }
            let children = entry.node != null && Array.isArray(entry.node.children) ? entry.node.children : [];
            for (let i = 0; i < children.length; i++) {
                stack.push({
                    node: children[i],
                    depth: entry.depth + 1,
                    parentId: entry.node.id
                });
            }
        }
        return null;
    }

    requestSelectNode(nodeId) {
        if (!this.canSelectNodeById(nodeId)) {
            return false;
        }

        let sender = typeof this.getSender === "function"
            ? this.getSender()
            : null;
        if (sender == null || typeof sender.sendMessage !== "function") {
            return this.isNodeSelected(nodeId) || this.selectNodeById(nodeId);
        }

        let target = this.createRuntimeTarget();
        if (target == null) {
            return this.isNodeSelected(nodeId) || this.selectNodeById(nodeId);
        }

        sender.sendMessage(createTreeIntentJobMessage(TREE_SELECT_NODE, {
            target: target,
            nodeId: nodeId
        }, {
            room: this.getRuntimeRoom()
        }));
        return true;
    }

    requestToggleNode(nodeId) {
        if (!this.canToggleNodeById(nodeId)) {
            return false;
        }

        let sender = typeof this.getSender === "function"
            ? this.getSender()
            : null;
        if (sender == null || typeof sender.sendMessage !== "function") {
            return this.toggleNodeById(nodeId);
        }

        let target = this.createRuntimeTarget();
        if (target == null) {
            return this.toggleNodeById(nodeId);
        }

        sender.sendMessage(createTreeIntentJobMessage(TREE_TOGGLE_NODE, {
            target: target,
            nodeId: nodeId
        }, {
            room: this.getRuntimeRoom()
        }));
        return true;
    }

    requestUpdateNode(nodeId, patch = null) {
        if (!this.canUpdateNodeById(nodeId, patch)) {
            return false;
        }

        let normalizedPatch = normalizeTreeNodePatch(patch);
        let sender = typeof this.getSender === "function"
            ? this.getSender()
            : null;
        if (sender == null || typeof sender.sendMessage !== "function") {
            return this.updateNodeById(nodeId, normalizedPatch);
        }

        let target = this.createRuntimeTarget();
        if (target == null) {
            return this.updateNodeById(nodeId, normalizedPatch);
        }

        sender.sendMessage(createTreeIntentJobMessage(TREE_UPDATE_NODE, {
            target: target,
            nodeId: nodeId,
            patch: normalizedPatch
        }, {
            room: this.getRuntimeRoom()
        }));
        return true;
    }

    applyStateConfig(state = null) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        if (Array.isArray(state.nodes)) {
            this.setNodes(state.nodes);
        }

        let selectedNodeId = normalizeTreeNodeId(state.selectedNodeId);
        if (selectedNodeId != null) {
            this.selectNodeById(selectedNodeId);
        } else if (Object.prototype.hasOwnProperty.call(state, "selectedNodeId")) {
            this.clearSelection();
        }
        return true;
    }

    getStateEnvironment() {
        let state = {};
        let nodes = this.getNodes();
        if (nodes.length > 0) {
            state.nodes = nodes;
        }

        let selectedNodeId = this.getSelectedNodeId();
        if (selectedNodeId != null) {
            state.selectedNodeId = selectedNodeId;
        }

        return Object.keys(state).length > 0 ? state : null;
    }

    transform(initiator) {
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
