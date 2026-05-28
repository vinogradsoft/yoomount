import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/list-container.html";
import {createRoleTemplate} from "./RoleTemplate";

const LIST_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        items: '[data-ym-role="list-items"]'
    },
    defaultRole: "items",
    requiredRoles: ["list-root", "list-items"]
});

const LIST_UI_LISTENERS = new WeakMap();

function resolveItemElement(target, root) {
    if (!(target instanceof Element) || !(root instanceof Element)) {
        return null;
    }

    let itemElement = target.closest('[data-ym-role="list-item"]');
    return itemElement instanceof Element && root.contains(itemElement)
        ? itemElement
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
export default class ListUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new ListUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return LIST_ROLE_TEMPLATE;
    }

    installDomListeners(component) {
        this.uninstallDomListeners(component);

        let root = this.resolveElement(component);
        if (!(root instanceof Element)) {
            return;
        }

        let handler = (event) => {
            let itemElement = resolveItemElement(event.target, root);
            if (!(itemElement instanceof Element)) {
                return;
            }
            if (itemElement.getAttribute("data-ym-state-disabled") === "true") {
                return;
            }

            let itemId = itemElement.getAttribute("data-ym-list-item-id");
            if (typeof itemId === "string" && itemId.length > 0
                && typeof component.requestSelectItem === "function") {
                component.requestSelectItem(itemId);
            }
        };

        root.addEventListener("click", handler);
        LIST_UI_LISTENERS.set(component, {
            root: root,
            handler: handler
        });
    }

    uninstallDomListeners(component) {
        let entry = LIST_UI_LISTENERS.get(component);
        if (entry == null) {
            return;
        }

        entry.root.removeEventListener("click", entry.handler);
        LIST_UI_LISTENERS.delete(component);
    }

    transform(component) {
        let root = this.resolveElement(component);
        let itemsContainer = this.resolveRoleTarget(component, "items");
        if (!(root instanceof Element) || !(itemsContainer instanceof Element)
            || typeof component.getItemDescriptors !== "function") {
            return;
        }

        let documentRef = itemsContainer.ownerDocument || document;
        let descriptors = component.getItemDescriptors();
        let fragment = documentRef.createDocumentFragment();

        for (let i = 0; i < descriptors.length; i++) {
            let itemElement = createElement(documentRef, "div", "studio-list__item", "list-item");
            this.renderItem(component, itemElement, descriptors[i], i);
            fragment.appendChild(itemElement);
        }

        clearElement(itemsContainer);
        itemsContainer.appendChild(fragment);
    }

    renderItem(component, itemElement, descriptor, index) {
        itemElement.setAttribute("data-ym-list-item-id", descriptor.id);
        itemElement.setAttribute("data-ym-list-item-index", String(index));
        if (descriptor.selected === true) {
            itemElement.setAttribute("data-ym-state-selected", "true");
        } else {
            itemElement.removeAttribute("data-ym-state-selected");
        }
        if (descriptor.disabled === true) {
            itemElement.setAttribute("data-ym-state-disabled", "true");
            itemElement.setAttribute("aria-disabled", "true");
        } else {
            itemElement.removeAttribute("data-ym-state-disabled");
            itemElement.removeAttribute("aria-disabled");
        }
        itemElement.tabIndex = descriptor.disabled === true ? -1 : 0;

        if (this.renderCustomItem(component, itemElement, descriptor, index)) {
            return;
        }

        this.renderDefaultItem(itemElement, descriptor);
    }

    renderCustomItem(component, itemElement, descriptor, index) {
        let renderer = typeof component.getItemRenderer === "function"
            ? component.getItemRenderer()
            : null;
        if (renderer == null) {
            return false;
        }

        let context = {
            component: component,
            item: descriptor,
            index: index,
            element: itemElement,
            document: itemElement.ownerDocument || document,
            updateItem(patch) {
                return typeof component.requestUpdateItem === "function"
                    ? component.requestUpdateItem(descriptor.id, patch)
                    : false;
            },
            selectItem() {
                return typeof component.requestSelectItem === "function"
                    ? component.requestSelectItem(descriptor.id)
                    : false;
            }
        };
        let rendered = typeof renderer === "function"
            ? renderer(descriptor, context)
            : typeof renderer.renderItem === "function"
                ? renderer.renderItem(descriptor, context)
                : null;

        if (rendered instanceof Node) {
            clearElement(itemElement);
            itemElement.appendChild(rendered);
            return true;
        }
        if (typeof rendered === "string") {
            itemElement.textContent = rendered;
            return true;
        }
        return rendered === true;
    }

    renderDefaultItem(itemElement, descriptor) {
        let documentRef = itemElement.ownerDocument || document;
        let content = createElement(documentRef, "div", "studio-list__item-content");

        let icon = createElement(documentRef, "span", "studio-list__item-icon", "list-item-icon");
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = typeof descriptor.icon === "string" ? descriptor.icon : "";
        content.appendChild(icon);

        let label = createElement(documentRef, "span", "studio-list__item-label", "list-item-label");
        label.textContent = typeof descriptor.label === "string" ? descriptor.label : descriptor.id;
        content.appendChild(label);

        clearElement(itemElement);
        itemElement.appendChild(content);
    }
}
