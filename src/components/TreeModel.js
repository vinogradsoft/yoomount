import ModelEvent from "./event/ModelEvent";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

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

export function normalizeTreeNodeId(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function createFallbackTreeNodeId(path = "node", index = 0) {
    let normalizedPath = typeof path === "string" && path.length > 0
        ? path.replace(/[^A-Za-z0-9_-]+/g, "-")
        : "node";
    return "node-" + normalizedPath + "-" + index;
}

export function normalizeTreeInsertIndex(index, count) {
    return Number.isInteger(index) && index >= 0 && index <= count
        ? index
        : null;
}

function normalizeTreeNodeList(nodes = [], path = "nodes", ids = new Set()) {
    if (!Array.isArray(nodes)) {
        return [];
    }

    let result = [];
    for (let i = 0; i < nodes.length; i++) {
        let node = normalizeTreeNode(nodes[i], i, path + "." + i, ids);
        if (node != null) {
            result.push(node);
        }
    }
    return result;
}

export function normalizeTreeNode(input = null, index = 0, path = "node", ids = new Set()) {
    let source = typeof input === "string"
        ? {
            id: input,
            label: input
        }
        : input;

    if (!isPlainObject(source)) {
        return null;
    }

    let id = normalizeTreeNodeId(source.id) || createFallbackTreeNodeId(path, index);
    if (ids.has(id)) {
        throw new Error('Tree node id "' + id + '" must be unique');
    }
    ids.add(id);

    let label = normalizeTreeNodeId(source.label)
        || normalizeTreeNodeId(source.title)
        || id;
    let node = {
        id: id,
        label: label
    };

    let icon = normalizeTreeNodeId(source.icon);
    if (icon != null) {
        node.icon = icon;
    }
    if (source.disabled === true) {
        node.disabled = true;
    }
    if (source.expanded === true) {
        node.expanded = true;
    }
    if (hasOwn(source, "value")) {
        node.value = cloneConfigValue(source.value);
    }
    if (hasOwn(source, "data")) {
        node.data = cloneConfigValue(source.data);
    }

    let children = normalizeTreeNodeList(source.children, path + ".children", ids);
    if (children.length > 0) {
        node.children = children;
    }

    return node;
}

export function normalizeTreeNodes(nodes = []) {
    return normalizeTreeNodeList(nodes, "nodes", new Set());
}

export function normalizeTreeNodePatch(patch = null) {
    if (!isPlainObject(patch)) {
        return null;
    }
    if (hasOwn(patch, "id")) {
        return null;
    }

    let result = {};
    if (hasOwn(patch, "label")) {
        result.label = normalizeTreeNodeId(patch.label);
    } else if (hasOwn(patch, "title")) {
        result.label = normalizeTreeNodeId(patch.title);
    }
    if (hasOwn(patch, "icon")) {
        result.icon = normalizeTreeNodeId(patch.icon);
    }
    if (hasOwn(patch, "disabled")) {
        result.disabled = patch.disabled === true;
    }
    if (hasOwn(patch, "expanded")) {
        result.expanded = patch.expanded === true;
    }
    if (hasOwn(patch, "value")) {
        result.value = cloneConfigValue(patch.value);
    }
    if (hasOwn(patch, "data")) {
        result.data = cloneConfigValue(patch.data);
    }
    if (hasOwn(patch, "children")) {
        result.children = Array.isArray(patch.children)
            ? cloneConfigValue(patch.children)
            : [];
    }

    return Object.keys(result).length > 0 ? result : null;
}

function applyTreeNodePatch(node, patch) {
    let updated = createTreeNodeStateConfig(node);
    if (updated == null) {
        return null;
    }

    if (hasOwn(patch, "label")) {
        let label = normalizeTreeNodeId(patch.label);
        updated.label = label != null ? label : updated.id;
    }
    if (hasOwn(patch, "icon")) {
        let icon = normalizeTreeNodeId(patch.icon);
        if (icon != null) {
            updated.icon = icon;
        } else {
            delete updated.icon;
        }
    }
    if (hasOwn(patch, "disabled")) {
        if (patch.disabled === true) {
            updated.disabled = true;
        } else {
            delete updated.disabled;
        }
    }
    if (hasOwn(patch, "expanded")) {
        if (patch.expanded === true) {
            updated.expanded = true;
        } else {
            delete updated.expanded;
        }
    }
    if (hasOwn(patch, "value")) {
        updated.value = cloneConfigValue(patch.value);
    }
    if (hasOwn(patch, "data")) {
        updated.data = cloneConfigValue(patch.data);
    }
    if (hasOwn(patch, "children")) {
        updated.children = Array.isArray(patch.children)
            ? cloneConfigValue(patch.children)
            : [];
    }

    return updated;
}

export function createTreeNodeStateConfig(node = null) {
    if (!isPlainObject(node)) {
        return null;
    }

    let id = normalizeTreeNodeId(node.id);
    if (id == null) {
        return null;
    }

    let result = {
        id: id
    };
    let label = normalizeTreeNodeId(node.label);
    if (label != null) {
        result.label = label;
    }
    let icon = normalizeTreeNodeId(node.icon);
    if (icon != null) {
        result.icon = icon;
    }
    if (node.disabled === true) {
        result.disabled = true;
    }
    if (node.expanded === true) {
        result.expanded = true;
    }
    if (hasOwn(node, "value")) {
        result.value = cloneConfigValue(node.value);
    }
    if (hasOwn(node, "data")) {
        result.data = cloneConfigValue(node.data);
    }

    let children = Array.isArray(node.children)
        ? node.children.map((child) => createTreeNodeStateConfig(child)).filter((child) => child != null)
        : [];
    if (children.length > 0) {
        result.children = children;
    }

    return result;
}

export function createTreeNodeDescriptor(node = null, selectedId = null, depth = 0, parentId = null) {
    let state = createTreeNodeStateConfig(node);
    if (state == null) {
        return null;
    }

    let children = Array.isArray(node.children) ? node.children : [];
    return Object.assign(state, {
        selected: state.id === selectedId,
        disabled: node != null && node.disabled === true,
        expanded: node != null && node.expanded === true,
        expandable: children.length > 0,
        depth: Number.isInteger(depth) && depth >= 0 ? depth : 0,
        parentId: parentId
    });
}

function appendVisibleNodeDescriptors(result, nodes = [], selectedId = null, depth = 0, parentId = null) {
    for (let i = 0; i < nodes.length; i++) {
        let node = nodes[i];
        let descriptor = createTreeNodeDescriptor(node, selectedId, depth, parentId);
        if (descriptor == null) {
            continue;
        }
        result.push(descriptor);
        if (descriptor.expanded === true && Array.isArray(node.children) && node.children.length > 0) {
            appendVisibleNodeDescriptors(result, node.children, selectedId, depth + 1, node.id);
        }
    }
}

export function createVisibleTreeNodeDescriptors(nodes = [], selectedId = null) {
    let result = [];
    appendVisibleNodeDescriptors(result, nodes, selectedId);
    return result;
}

function findNodeEntry(nodes = [], nodeId = null, parentId = null, depth = 0) {
    if (normalizeTreeNodeId(nodeId) == null) {
        return null;
    }

    for (let i = 0; i < nodes.length; i++) {
        let node = nodes[i];
        if (node != null && node.id === nodeId) {
            return {
                node: node,
                index: i,
                siblings: nodes,
                parentId: parentId,
                depth: depth
            };
        }

        if (node != null && Array.isArray(node.children)) {
            let childEntry = findNodeEntry(node.children, nodeId, node.id, depth + 1);
            if (childEntry != null) {
                return childEntry;
            }
        }
    }

    return null;
}

export default class TreeModel {

    constructor(nodes = []) {
        this.stateChangeListeners = new Map();
        this.nodes = [];
        this.selectedId = null;
        this.setNodes(nodes, {silent: true});
    }

    addStateChangedListener(listener) {
        if (listener == null) {
            return false;
        }
        this.stateChangeListeners.set(listener, listener);
        return true;
    }

    removeStateChangedListener(listener) {
        return this.stateChangeListeners.delete(listener);
    }

    fireStateChanged(data, type) {
        let event = new ModelEvent(this, data, type);
        for (let [key, listener] of this.stateChangeListeners) {
            if (listener != null && typeof listener.stateChanged === "function") {
                listener.stateChanged(event);
            }
        }
    }

    getNodes() {
        return this.nodes.map((node) => createTreeNodeStateConfig(node)).filter((node) => node != null);
    }

    getVisibleNodeDescriptors() {
        return createVisibleTreeNodeDescriptors(this.nodes, this.selectedId);
    }

    getNodeById(nodeId) {
        let entry = findNodeEntry(this.nodes, nodeId);
        return entry == null ? null : entry.node;
    }

    hasNode(nodeId) {
        return this.getNodeById(nodeId) != null;
    }

    setNodes(nodes = [], {silent = false} = {}) {
        let normalized = normalizeTreeNodes(nodes);
        let oldNodes = this.nodes;
        let oldSelectedId = this.selectedId;

        this.nodes = normalized;
        if (this.selectedId != null && !this.hasNode(this.selectedId)) {
            this.selectedId = null;
        }

        if (silent !== true) {
            this.fireStateChanged({
                oldNodes: oldNodes,
                nodes: this.nodes,
                oldSelectedId: oldSelectedId,
                selectedId: this.selectedId
            }, "SET_NODES");
        }
        return true;
    }

    addNode(parentId = null, node = null) {
        if (arguments.length === 1) {
            return this.insertNode(null, this.nodes.length, parentId);
        }

        let parent = normalizeTreeNodeId(parentId) == null ? null : this.getNodeById(parentId);
        let count = parent == null ? this.nodes.length : Array.isArray(parent.children) ? parent.children.length : 0;
        return this.insertNode(parentId, count, node);
    }

    insertNode(parentId = null, index = 0, node = null) {
        let normalizedParentId = normalizeTreeNodeId(parentId);
        let nextNodes = this.getNodes();
        let parentEntry = normalizedParentId == null ? null : findNodeEntry(nextNodes, normalizedParentId);
        if (normalizedParentId != null && parentEntry == null) {
            return false;
        }

        let siblings = parentEntry == null
            ? nextNodes
            : Array.isArray(parentEntry.node.children)
                ? parentEntry.node.children
                : [];
        let insertIndex = normalizeTreeInsertIndex(index, siblings.length);
        if (insertIndex == null) {
            return false;
        }

        let normalizedNode = normalizeTreeNode(node, insertIndex, "node", new Set());
        if (normalizedNode == null) {
            return false;
        }

        siblings.splice(insertIndex, 0, normalizedNode);
        if (parentEntry != null) {
            parentEntry.node.children = siblings;
            parentEntry.node.expanded = true;
        }

        let normalized = normalizeTreeNodes(nextNodes);
        let oldNodes = this.nodes;
        this.nodes = normalized;
        this.fireStateChanged({
            oldNodes: oldNodes,
            parentId: normalizedParentId,
            node: normalizedNode,
            index: insertIndex
        }, "INSERT_NODE");
        return true;
    }

    updateNodeById(nodeId, patch = null) {
        let normalizedPatch = normalizeTreeNodePatch(patch);
        let nextNodes = this.getNodes();
        let entry = findNodeEntry(nextNodes, nodeId);
        if (entry == null || normalizedPatch == null) {
            return false;
        }

        let oldNode = createTreeNodeStateConfig(entry.node);
        let updated = applyTreeNodePatch(entry.node, normalizedPatch);
        if (updated == null) {
            return false;
        }

        entry.siblings.splice(entry.index, 1, updated);
        let normalized = normalizeTreeNodes(nextNodes);
        let oldSelectedId = this.selectedId;

        this.nodes = normalized;
        if (updated.disabled === true && updated.id === this.selectedId) {
            this.selectedId = null;
        }

        this.fireStateChanged({
            oldNode: oldNode,
            node: updated,
            nodeId: nodeId,
            patch: normalizedPatch,
            oldSelectedId: oldSelectedId,
            selectedId: this.selectedId
        }, "UPDATE_NODE");
        return true;
    }

    setNodeExpandedById(nodeId, expanded) {
        let nextNodes = this.getNodes();
        let entry = findNodeEntry(nextNodes, nodeId);
        if (entry == null || !Array.isArray(entry.node.children) || entry.node.children.length === 0) {
            return false;
        }

        let nextExpanded = expanded === true;
        if ((entry.node.expanded === true) === nextExpanded) {
            return false;
        }

        let oldNode = createTreeNodeStateConfig(entry.node);
        if (nextExpanded) {
            entry.node.expanded = true;
        } else {
            delete entry.node.expanded;
        }
        this.nodes = normalizeTreeNodes(nextNodes);
        this.fireStateChanged({
            oldNode: oldNode,
            node: createTreeNodeStateConfig(entry.node),
            nodeId: nodeId,
            expanded: nextExpanded
        }, nextExpanded ? "EXPAND_NODE" : "COLLAPSE_NODE");
        return true;
    }

    toggleNodeById(nodeId) {
        let node = this.getNodeById(nodeId);
        return node != null
            ? this.setNodeExpandedById(nodeId, node.expanded !== true)
            : false;
    }

    selectNodeById(nodeId) {
        let node = this.getNodeById(nodeId);
        if (node == null || node.disabled === true) {
            return false;
        }
        if (this.selectedId === node.id) {
            return false;
        }

        let oldSelectedId = this.selectedId;
        this.selectedId = node.id;
        this.fireStateChanged({
            oldSelectedId: oldSelectedId,
            selectedId: this.selectedId
        }, "SELECT_NODE");
        return true;
    }

    clearSelection() {
        if (this.selectedId == null) {
            return false;
        }

        let oldSelectedId = this.selectedId;
        this.selectedId = null;
        this.fireStateChanged({
            oldSelectedId: oldSelectedId,
            selectedId: null
        }, "CLEAR_SELECTION");
        return true;
    }

    getSelectedNodeId() {
        return this.selectedId;
    }
}
