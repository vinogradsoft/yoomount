import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/tree-container.html";
import {createRoleTemplate} from "./RoleTemplate";

const TREE_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        nodes: '[data-ym-role="tree-nodes"]'
    },
    defaultRole: "nodes",
    requiredRoles: ["tree-root", "tree-nodes"]
});

const TREE_UI_LISTENERS = new WeakMap();

function resolveNodeElement(target, root) {
    if (!(target instanceof Element) || !(root instanceof Element)) {
        return null;
    }

    let nodeElement = target.closest('[data-ym-role="tree-node"]');
    return nodeElement instanceof Element && root.contains(nodeElement)
        ? nodeElement
        : null;
}

function resolveToggleElement(target, root) {
    if (!(target instanceof Element) || !(root instanceof Element)) {
        return null;
    }

    let toggleElement = target.closest('[data-ym-role="tree-node-toggle"]');
    return toggleElement instanceof Element && root.contains(toggleElement)
        ? toggleElement
        : null;
}

function createElement(documentRef, tagName, className, role = null) {
    let element = documentRef.createElement(tagName);
    if (typeof className === "string" && className.length > 0) {
        element.className = className;
    }
    if (typeof role === "string" && role.length > 0) {
        element.setAttribute("data-ym-role", role);
    }
    return element;
}

function clearElement(element) {
    while (element.firstChild != null) {
        element.removeChild(element.firstChild);
    }
}

var ui = null;
export default class TreeUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new TreeUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return TREE_ROLE_TEMPLATE;
    }

    installDomListeners(component) {
        this.uninstallDomListeners(component);

        let root = this.resolveElement(component);
        if (!(root instanceof Element)) {
            return;
        }

        let clickHandler = (event) => {
            let nodeElement = resolveNodeElement(event.target, root);
            if (!(nodeElement instanceof Element)) {
                return;
            }

            let nodeId = nodeElement.getAttribute("data-ym-tree-node-id");
            if (typeof nodeId !== "string" || nodeId.length < 1) {
                return;
            }

            let toggleElement = resolveToggleElement(event.target, root);
            if (toggleElement instanceof Element) {
                event.preventDefault();
                event.stopPropagation();
                if (toggleElement.getAttribute("data-ym-state-expandable") === "true"
                    && typeof component.requestToggleNode === "function") {
                    component.requestToggleNode(nodeId);
                }
                return;
            }

            if (nodeElement.getAttribute("data-ym-state-disabled") === "true") {
                return;
            }
            if (typeof component.requestSelectNode === "function") {
                component.requestSelectNode(nodeId);
            }
        };

        let keyHandler = (event) => {
            let nodeElement = resolveNodeElement(event.target, root);
            if (!(nodeElement instanceof Element)) {
                return;
            }

            let nodeId = nodeElement.getAttribute("data-ym-tree-node-id");
            if (typeof nodeId !== "string" || nodeId.length < 1) {
                return;
            }

            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                if (nodeElement.getAttribute("data-ym-state-disabled") !== "true"
                    && typeof component.requestSelectNode === "function") {
                    component.requestSelectNode(nodeId);
                }
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                if (nodeElement.getAttribute("aria-expanded") === "false"
                    && typeof component.requestToggleNode === "function") {
                    component.requestToggleNode(nodeId);
                }
            } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                if (nodeElement.getAttribute("aria-expanded") === "true"
                    && typeof component.requestToggleNode === "function") {
                    component.requestToggleNode(nodeId);
                }
            }
        };

        root.addEventListener("click", clickHandler);
        root.addEventListener("keydown", keyHandler);
        TREE_UI_LISTENERS.set(component, {
            root: root,
            clickHandler: clickHandler,
            keyHandler: keyHandler
        });
    }

    uninstallDomListeners(component) {
        let entry = TREE_UI_LISTENERS.get(component);
        if (entry == null) {
            return;
        }

        entry.root.removeEventListener("click", entry.clickHandler);
        entry.root.removeEventListener("keydown", entry.keyHandler);
        TREE_UI_LISTENERS.delete(component);
    }

    transform(component) {
        let root = this.resolveElement(component);
        let nodesContainer = this.resolveRoleTarget(component, "nodes");
        if (!(root instanceof Element) || !(nodesContainer instanceof Element)
            || typeof component.getVisibleNodeDescriptors !== "function") {
            return;
        }

        let documentRef = nodesContainer.ownerDocument || document;
        let descriptors = component.getVisibleNodeDescriptors();
        let fragment = documentRef.createDocumentFragment();

        root.setAttribute("role", "tree");
        nodesContainer.setAttribute("role", "group");

        for (let i = 0; i < descriptors.length; i++) {
            let nodeElement = createElement(documentRef, "div", "studio-tree__node", "tree-node");
            this.renderNode(component, nodeElement, descriptors[i], i);
            fragment.appendChild(nodeElement);
        }

        clearElement(nodesContainer);
        nodesContainer.appendChild(fragment);
    }

    renderNode(component, nodeElement, descriptor, index) {
        nodeElement.setAttribute("data-ym-tree-node-id", descriptor.id);
        nodeElement.setAttribute("data-ym-tree-node-index", String(index));
        nodeElement.setAttribute("data-ym-tree-node-depth", String(descriptor.depth));
        nodeElement.style.setProperty("--studio-tree-node-depth", String(descriptor.depth));
        nodeElement.setAttribute("role", "treeitem");
        nodeElement.setAttribute("aria-level", String(descriptor.depth + 1));
        if (descriptor.expandable === true) {
            nodeElement.setAttribute("aria-expanded", descriptor.expanded === true ? "true" : "false");
        } else {
            nodeElement.removeAttribute("aria-expanded");
        }
        if (descriptor.selected === true) {
            nodeElement.setAttribute("data-ym-state-selected", "true");
            nodeElement.setAttribute("aria-selected", "true");
        } else {
            nodeElement.removeAttribute("data-ym-state-selected");
            nodeElement.setAttribute("aria-selected", "false");
        }
        if (descriptor.disabled === true) {
            nodeElement.setAttribute("data-ym-state-disabled", "true");
            nodeElement.setAttribute("aria-disabled", "true");
        } else {
            nodeElement.removeAttribute("data-ym-state-disabled");
            nodeElement.removeAttribute("aria-disabled");
        }
        nodeElement.tabIndex = descriptor.disabled === true ? -1 : 0;

        if (this.renderCustomNode(component, nodeElement, descriptor, index)) {
            return;
        }

        this.renderDefaultNode(nodeElement, descriptor);
    }

    renderCustomNode(component, nodeElement, descriptor, index) {
        let renderer = typeof component.getNodeRenderer === "function"
            ? component.getNodeRenderer()
            : null;
        if (renderer == null) {
            return false;
        }

        let context = {
            component: component,
            node: descriptor,
            index: index,
            element: nodeElement,
            document: nodeElement.ownerDocument || document,
            getNodeDescriptor() {
                return typeof component.getNodeDescriptorById === "function"
                    ? component.getNodeDescriptorById(descriptor.id)
                    : null;
            },
            updateNode(patch) {
                return typeof component.requestUpdateNode === "function"
                    ? component.requestUpdateNode(descriptor.id, patch)
                    : false;
            },
            selectNode() {
                return typeof component.requestSelectNode === "function"
                    ? component.requestSelectNode(descriptor.id)
                    : false;
            },
            toggleNode() {
                return typeof component.requestToggleNode === "function"
                    ? component.requestToggleNode(descriptor.id)
                    : false;
            },
            expandNode() {
                return typeof component.expandNodeById === "function"
                    ? component.expandNodeById(descriptor.id)
                    : false;
            },
            collapseNode() {
                return typeof component.collapseNodeById === "function"
                    ? component.collapseNodeById(descriptor.id)
                    : false;
            }
        };
        let rendered = typeof renderer === "function"
            ? renderer(descriptor, context)
            : typeof renderer.renderNode === "function"
                ? renderer.renderNode(descriptor, context)
                : null;

        if (rendered instanceof Node) {
            clearElement(nodeElement);
            nodeElement.appendChild(rendered);
            return true;
        }
        if (typeof rendered === "string") {
            nodeElement.textContent = rendered;
            return true;
        }
        return rendered === true;
    }

    renderDefaultNode(nodeElement, descriptor) {
        let documentRef = nodeElement.ownerDocument || document;
        let content = createElement(documentRef, "div", "studio-tree__node-content");

        let toggle = createElement(documentRef, "button", "studio-tree__node-toggle", "tree-node-toggle");
        toggle.type = "button";
        toggle.setAttribute("data-dnd-no-drag", "");
        toggle.setAttribute("tabindex", "-1");
        toggle.setAttribute("data-ym-state-expandable", descriptor.expandable === true ? "true" : "false");
        toggle.setAttribute("aria-hidden", descriptor.expandable === true ? "false" : "true");
        toggle.setAttribute("aria-label", descriptor.expanded === true ? "Collapse" : "Expand");
        toggle.textContent = descriptor.expandable === true
            ? descriptor.expanded === true ? "v" : ">"
            : "";
        content.appendChild(toggle);

        let icon = createElement(documentRef, "span", "studio-tree__node-icon", "tree-node-icon");
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = typeof descriptor.icon === "string" ? descriptor.icon : "";
        content.appendChild(icon);

        let label = createElement(documentRef, "span", "studio-tree__node-label", "tree-node-label");
        label.textContent = typeof descriptor.label === "string" ? descriptor.label : descriptor.id;
        content.appendChild(label);

        clearElement(nodeElement);
        nodeElement.appendChild(content);
    }
}
