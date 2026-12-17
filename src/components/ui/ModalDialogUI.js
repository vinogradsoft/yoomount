import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/modal-dialog-container.html";
import {createRoleTemplate} from "./RoleTemplate";

const MODAL_DIALOG_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        backdrop: '[data-ym-role="modal-backdrop"]',
        surface: '[data-ym-role="modal-surface"]',
        title: '[data-ym-role="modal-title"]',
        close: '[data-ym-role="modal-close-trigger"]',
        message: '[data-ym-role="modal-message"]',
        content: '[data-ym-role="modal-content"]',
        footer: '[data-ym-role="modal-footer"]',
        actions: '[data-ym-role="modal-actions"]'
    },
    defaultRole: "content",
    requiredRoles: [
        "modal-root",
        "modal-backdrop",
        "modal-surface",
        "modal-title",
        "modal-close-trigger",
        "modal-message",
        "modal-content",
        "modal-footer",
        "modal-actions"
    ]
});

const MODAL_DIALOG_UI_LISTENERS = new WeakMap();
const OPEN_MODAL_DIALOGS = new WeakMap();
const FOCUSABLE_SELECTOR = 'button, input, select, textarea, a[href], [tabindex], [contenteditable="true"]';

function getOpenDialogs(documentRef) {
    if (!OPEN_MODAL_DIALOGS.has(documentRef)) {
        OPEN_MODAL_DIALOGS.set(documentRef, []);
    }
    return OPEN_MODAL_DIALOGS.get(documentRef);
}

function isActiveDialog(entry) {
    return entry.root.isConnected && entry.component.isUiAvailable();
}

function isTopDialog(entry) {
    return getOpenDialogs(entry.document).filter(isActiveDialog).at(-1) === entry;
}

function getDialogMenus(entry) {
    let menus = [];
    let visited = new Set();
    let visit = (component) => {
        if (component == null || visited.has(component)) {
            return;
        }
        visited.add(component);
        let menu = component.getMenu?.();
        if (menu != null) {
            menus.push(menu);
        }
        visit(menu);
        for (let child of component.getChildComponents?.() || []) {
            visit(child);
        }
    };
    visit(entry.component);
    return menus;
}

function getDialogFocusRoots(entry) {
    let menuRoots = getDialogMenus(entry).map((menu) => menu.getHtml()?.get())
        .filter((root) => root?.isConnected && !entry.root.contains(root));
    return [entry.root, ...menuRoots];
}

function containsDialogFocus(entry, target) {
    return getDialogFocusRoots(entry).some((root) => root.contains(target));
}

function isAvailableForFocus(element) {
    if (!(element instanceof Element) || !element.isConnected || element.matches(':disabled, input[type="hidden"]')) {
        return false;
    }
    for (let current = element; current instanceof Element; current = current.parentElement) {
        let style = current.ownerDocument.defaultView.getComputedStyle(current);
        if (current.hidden || current.hasAttribute("inert") || current.getAttribute("aria-hidden") === "true"
            || style.display === "none" || style.visibility === "hidden") {
            return false;
        }
    }
    return typeof element.focus === "function";
}

function getFocusTargets(entry) {
    return Array.from(new Set(getDialogFocusRoots(entry).flatMap((root) => Array.from(root.querySelectorAll(FOCUSABLE_SELECTOR)))))
        .filter((element) => element.tabIndex >= 0 && isAvailableForFocus(element))
        .sort((left, right) => (left.tabIndex || Infinity) - (right.tabIndex || Infinity));
}

function focusDialog(entry, last = false) {
    let targets = getFocusTargets(entry);
    let target = last ? targets.at(-1) : targets[0];
    target = target || entry.surface;
    if (isAvailableForFocus(target)) {
        target.focus();
    }
}

function releaseDialogFocus(entry) {
    let entries = getOpenDialogs(entry.document);
    let index = entries.indexOf(entry);
    if (index < 0) {
        return;
    }
    let wasTop = !entries.slice(index + 1).some(isActiveDialog);
    entries.splice(index, 1);
    for (let menu of getDialogMenus(entry)) {
        menu.getMenuManager()?.closeMenu?.();
        menu.setVisible(false);
    }
    for (let dialog of entries) {
        if (entry.root.contains(dialog.previousFocus)) {
            dialog.previousFocus = entry.previousFocus;
        }
    }
    if (wasTop) {
        let top = entries.filter(isActiveDialog).at(-1);
        if (isAvailableForFocus(entry.previousFocus) && (top == null || containsDialogFocus(top, entry.previousFocus))) {
            entry.previousFocus.focus();
        } else if (top != null) {
            focusDialog(top);
        }
    }
    entry.previousFocus = null;
}

function clearElement(element) {
    while (element.firstChild != null) {
        element.removeChild(element.firstChild);
    }
}

function resolveActionElement(target, root) {
    if (!(target instanceof Element) || !(root instanceof Element)) {
        return null;
    }
    let actionElement = target.closest("[data-ym-modal-action-id]");
    return actionElement instanceof Element && root.contains(actionElement)
        ? actionElement
        : null;
}

function setText(element, value) {
    if (element instanceof Element) {
        element.textContent = typeof value === "string" ? value : "";
    }
}

var ui = null;
export default class ModalDialogUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new ModalDialogUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return MODAL_DIALOG_ROLE_TEMPLATE;
    }

    installDomListeners(component) {
        this.uninstallDomListeners(component);

        let root = this.resolveElement(component);
        if (!(root instanceof Element)) {
            return;
        }

        let clickHandler = (event) => {
            if (!(event.target instanceof Element)
                || event.target.closest('[data-ym-role="modal-root"]') !== root) {
                return;
            }
            let closeElement = event.target instanceof Element
                ? event.target.closest('[data-ym-role="modal-close-trigger"]')
                : null;
            if (closeElement instanceof Element && root.contains(closeElement)) {
                event.preventDefault();
                component.requestClose();
                return;
            }

            let actionElement = resolveActionElement(event.target, root);
            if (actionElement instanceof Element) {
                event.preventDefault();
                if (actionElement.getAttribute("data-ym-state-disabled") === "true") {
                    return;
                }
                component.requestTriggerAction(actionElement.getAttribute("data-ym-modal-action-id"));
                return;
            }

            let backdrop = this.resolveRoleTarget(component, "backdrop");
            if (event.target === backdrop && component.getCloseOnBackdrop()) {
                event.preventDefault();
                component.requestClose();
            }
        };

        let documentRef = root.ownerDocument || document;
        let keyHandler = (event) => {
            if (!isTopDialog(entry) || event.defaultPrevented) {
                return;
            }
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopImmediatePropagation();
                if (component.getCloseOnEscape()) {
                    component.requestClose();
                }
            } else if (event.key === "Tab") {
                let targets = getFocusTargets(entry);
                let active = documentRef.activeElement;
                if (targets.length === 0 || !targets.includes(active)
                    || (event.shiftKey ? active === targets[0] : active === targets.at(-1))) {
                    event.preventDefault();
                    focusDialog(entry, event.shiftKey);
                }
            }
        };
        let focusHandler = (event) => {
            if (isTopDialog(entry) && !containsDialogFocus(entry, event.target)) {
                focusDialog(entry);
            }
        };

        root.addEventListener("click", clickHandler);
        documentRef.addEventListener("keydown", keyHandler);
        documentRef.addEventListener("focusin", focusHandler, true);
        let entry = {
            component: component,
            root: root,
            document: documentRef,
            surface: this.resolveRoleTarget(component, "surface"),
            clickHandler: clickHandler,
            keyHandler: keyHandler,
            focusHandler: focusHandler,
            previousFocus: null
        };
        MODAL_DIALOG_UI_LISTENERS.set(component, entry);
        this.syncDialogFocus(component);
    }

    uninstallDomListeners(component) {
        let entry = MODAL_DIALOG_UI_LISTENERS.get(component);
        if (entry == null) {
            return;
        }

        entry.root.removeEventListener("click", entry.clickHandler);
        entry.document.removeEventListener("keydown", entry.keyHandler);
        entry.document.removeEventListener("focusin", entry.focusHandler, true);
        releaseDialogFocus(entry);
        MODAL_DIALOG_UI_LISTENERS.delete(component);
    }

    componentUiAvailabilityChanged(event) {
        this.syncDialogFocus(event.getSource());
    }

    syncDialogFocus(component) {
        let entry = MODAL_DIALOG_UI_LISTENERS.get(component);
        if (entry == null) {
            return;
        }
        if (!component.isOpen() || !component.isUiAvailable()) {
            releaseDialogFocus(entry);
            return;
        }
        let entries = getOpenDialogs(entry.document);
        if (!entries.includes(entry) && entry.root.isConnected) {
            entry.previousFocus = entry.document.activeElement;
            entries.push(entry);
        }
        // A parent may finish its projection after a retained child dialog becomes available.
        let top = entries.filter(isActiveDialog).at(-1);
        if (top != null && !containsDialogFocus(top, entry.document.activeElement)) {
            focusDialog(top);
        }
    }

    transform(component) {
        let root = this.resolveElement(component);
        if (!(root instanceof Element)) {
            return;
        }

        let isOpen = component.isOpen();
        root.setAttribute("data-ym-state-open", isOpen ? "true" : "false");
        root.setAttribute("data-ym-modal-variant", component.getVariant());
        root.setAttribute("data-ym-modal-size", component.getSize());
        root.setAttribute("aria-hidden", isOpen ? "false" : "true");

        let surface = this.resolveRoleTarget(component, "surface");
        if (surface instanceof Element) {
            surface.setAttribute("role", "dialog");
            surface.setAttribute("aria-modal", "true");
            surface.setAttribute("tabindex", "-1");
        }

        setText(this.resolveRoleTarget(component, "title"), component.getTitle());
        let message = component.getMessage();
        let messageElement = this.resolveRoleTarget(component, "message");
        setText(messageElement, message);
        if (messageElement instanceof Element) {
            messageElement.style.display = message.length > 0 ? "" : "none";
        }

        let focusedActionId = root.contains(root.ownerDocument.activeElement)
            ? root.ownerDocument.activeElement.getAttribute("data-ym-modal-action-id")
            : null;
        this.renderActions(component);
        if (focusedActionId != null && isOpen) {
            let action = Array.from(root.querySelectorAll("[data-ym-modal-action-id]"))
                .find((element) => element.getAttribute("data-ym-modal-action-id") === focusedActionId);
            if (isAvailableForFocus(action)) {
                action.focus();
            }
        }
        this.syncDialogFocus(component);
    }

    renderActions(component) {
        let actionsElement = this.resolveRoleTarget(component, "actions");
        if (!(actionsElement instanceof Element)) {
            return;
        }

        let actions = component.getActionDescriptors();
        clearElement(actionsElement);
        for (let i = 0; i < actions.length; i++) {
            let action = actions[i];
            let button = actionsElement.ownerDocument.createElement("button");
            button.type = "button";
            button.className = "studio-modal-dialog__action";
            button.setAttribute("data-ym-role", "modal-action");
            button.setAttribute("data-ym-modal-action-id", action.id);
            button.setAttribute("data-ym-modal-action-kind", action.kind);
            button.setAttribute("data-ym-state-disabled", action.disabled === true ? "true" : "false");
            button.disabled = action.disabled === true;
            button.textContent = action.label;
            actionsElement.appendChild(button);
        }

        let footer = this.resolveRoleTarget(component, "footer");
        if (footer instanceof Element) {
            footer.setAttribute("data-ym-state-empty", actions.length > 0 ? "false" : "true");
        }
    }
}
