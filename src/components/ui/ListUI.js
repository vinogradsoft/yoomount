import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/list-container.html";
import {createRoleTemplate} from "./RoleTemplate";
import {LIST_DISPLAY_MODE_DROPDOWN} from "../ListModel";

const LIST_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        trigger: '[data-ym-role="list-trigger"]',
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

function resolveTriggerElement(target, root) {
    if (!(target instanceof Element) || !(root instanceof Element)) {
        return null;
    }

    let triggerElement = target.closest('[data-ym-role="list-trigger"]');
    return triggerElement instanceof Element && root.contains(triggerElement)
        ? triggerElement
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

function findSelectedDescriptor(descriptors = []) {
    for (let i = 0; i < descriptors.length; i++) {
        if (descriptors[i] != null && descriptors[i].selected === true) {
            return descriptors[i];
        }
    }
    return null;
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
            let triggerElement = resolveTriggerElement(event.target, root);
            if (triggerElement instanceof Element) {
                if (this.getDisplayMode(component) !== LIST_DISPLAY_MODE_DROPDOWN) {
                    return;
                }
                event.preventDefault();
                this.setDropdownOpen(component, !this.isDropdownOpen(component));
                return;
            }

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
                let accepted = component.requestSelectItem(itemId);
                if (accepted === true && this.getDisplayMode(component) === LIST_DISPLAY_MODE_DROPDOWN) {
                    this.setDropdownOpen(component, false);
                }
            }
        };

        let keyHandler = (event) => {
            if (event.key === "Escape" && this.getDisplayMode(component) === LIST_DISPLAY_MODE_DROPDOWN) {
                this.setDropdownOpen(component, false);
            }
        };

        let documentRef = root.ownerDocument || document;
        let documentHandler = (event) => {
            if (this.getDisplayMode(component) !== LIST_DISPLAY_MODE_DROPDOWN) {
                return;
            }
            if (event.target instanceof Node && root.contains(event.target)) {
                return;
            }
            this.setDropdownOpen(component, false);
        };

        root.addEventListener("click", handler);
        root.addEventListener("keydown", keyHandler);
        documentRef.addEventListener("click", documentHandler);
        LIST_UI_LISTENERS.set(component, {
            root: root,
            document: documentRef,
            handler: handler,
            keyHandler: keyHandler,
            documentHandler: documentHandler
        });
    }

    uninstallDomListeners(component) {
        let entry = LIST_UI_LISTENERS.get(component);
        if (entry == null) {
            return;
        }

        entry.root.removeEventListener("click", entry.handler);
        entry.root.removeEventListener("keydown", entry.keyHandler);
        entry.document.removeEventListener("click", entry.documentHandler);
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
        let displayMode = this.getDisplayMode(component);
        let triggerElement = this.ensureTriggerElement(component, root, itemsContainer, documentRef);

        root.setAttribute("data-ym-list-display-mode", displayMode);
        if (displayMode !== LIST_DISPLAY_MODE_DROPDOWN) {
            this.setDropdownOpen(component, false);
        } else {
            this.syncDropdownOpenState(component);
        }
        this.renderTrigger(component, triggerElement, descriptors);
        itemsContainer.setAttribute("role", displayMode === LIST_DISPLAY_MODE_DROPDOWN ? "listbox" : "list");

        for (let i = 0; i < descriptors.length; i++) {
            let itemElement = createElement(documentRef, "div", "studio-list__item", "list-item");
            this.renderItem(component, itemElement, descriptors[i], i);
            fragment.appendChild(itemElement);
        }

        clearElement(itemsContainer);
        itemsContainer.appendChild(fragment);
    }

    getDisplayMode(component) {
        return component != null && typeof component.getDisplayMode === "function"
            ? component.getDisplayMode()
            : "list";
    }

    isDropdownOpen(component) {
        let root = this.resolveElement(component);
        return root instanceof Element && root.getAttribute("data-ym-state-open") === "true";
    }

    setDropdownOpen(component, open) {
        let root = this.resolveElement(component);
        if (!(root instanceof Element)) {
            return false;
        }

        let isOpen = open === true && this.getDisplayMode(component) === LIST_DISPLAY_MODE_DROPDOWN;
        root.setAttribute("data-ym-state-open", isOpen ? "true" : "false");
        let triggerElement = this.resolveRoleTarget(component, "trigger");
        if (triggerElement instanceof Element) {
            triggerElement.setAttribute("aria-expanded", isOpen ? "true" : "false");
        }
        return true;
    }

    syncDropdownOpenState(component) {
        return this.setDropdownOpen(component, this.isDropdownOpen(component));
    }

    ensureTriggerElement(component, root, itemsContainer, documentRef) {
        let triggerElement = this.resolveRoleTarget(component, "trigger");
        if (triggerElement instanceof Element) {
            return triggerElement;
        }

        let button = documentRef.createElement("button");
        button.type = "button";
        button.className = "studio-list__trigger";
        button.setAttribute("data-ym-role", "list-trigger");
        button.setAttribute("data-dnd-no-drag", "");

        root.insertBefore(button, itemsContainer);
        return button;
    }

    renderTrigger(component, triggerElement, descriptors) {
        if (!(triggerElement instanceof Element)) {
            return;
        }

        let displayMode = this.getDisplayMode(component);
        let isDropdown = displayMode === LIST_DISPLAY_MODE_DROPDOWN;
        let selectedDescriptor = findSelectedDescriptor(descriptors);
        let label = selectedDescriptor != null && typeof selectedDescriptor.label === "string"
            ? selectedDescriptor.label
            : "Select item";
        let icon = selectedDescriptor != null && typeof selectedDescriptor.icon === "string"
            ? selectedDescriptor.icon
            : "";

        if (triggerElement instanceof HTMLButtonElement) {
            triggerElement.type = "button";
        } else {
            triggerElement.setAttribute("role", "button");
        }

        triggerElement.tabIndex = isDropdown ? 0 : -1;
        triggerElement.setAttribute("aria-haspopup", "listbox");
        triggerElement.setAttribute("aria-expanded", this.isDropdownOpen(component) ? "true" : "false");
        triggerElement.setAttribute("aria-hidden", isDropdown ? "false" : "true");

        clearElement(triggerElement);

        let documentRef = triggerElement.ownerDocument || document;
        let content = createElement(documentRef, "span", "studio-list__trigger-content");
        let iconElement = createElement(documentRef, "span", "studio-list__trigger-icon");
        iconElement.setAttribute("aria-hidden", "true");
        iconElement.textContent = icon;
        content.appendChild(iconElement);

        let labelElement = createElement(documentRef, "span", "studio-list__trigger-label");
        labelElement.textContent = label;
        content.appendChild(labelElement);
        triggerElement.appendChild(content);

        let arrow = createElement(documentRef, "span", "studio-list__trigger-arrow");
        arrow.setAttribute("aria-hidden", "true");
        triggerElement.appendChild(arrow);
    }

    renderItem(component, itemElement, descriptor, index) {
        itemElement.setAttribute("data-ym-list-item-id", descriptor.id);
        itemElement.setAttribute("data-ym-list-item-index", String(index));
        if (this.getDisplayMode(component) === LIST_DISPLAY_MODE_DROPDOWN) {
            itemElement.setAttribute("role", "option");
            itemElement.setAttribute("aria-selected", descriptor.selected === true ? "true" : "false");
        }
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
            getItemDescriptor() {
                return typeof component.getItemDescriptorById === "function"
                    ? component.getItemDescriptorById(descriptor.id)
                    : null;
            },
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
