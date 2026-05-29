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
            if (event.key === "Escape" && component.isOpen() && component.getCloseOnEscape()) {
                event.preventDefault();
                component.requestClose();
            }
        };

        root.addEventListener("click", clickHandler);
        documentRef.addEventListener("keydown", keyHandler);
        MODAL_DIALOG_UI_LISTENERS.set(component, {
            root: root,
            document: documentRef,
            clickHandler: clickHandler,
            keyHandler: keyHandler
        });
    }

    uninstallDomListeners(component) {
        let entry = MODAL_DIALOG_UI_LISTENERS.get(component);
        if (entry == null) {
            return;
        }

        entry.root.removeEventListener("click", entry.clickHandler);
        entry.document.removeEventListener("keydown", entry.keyHandler);
        MODAL_DIALOG_UI_LISTENERS.delete(component);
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
        }

        setText(this.resolveRoleTarget(component, "title"), component.getTitle());
        let message = component.getMessage();
        let messageElement = this.resolveRoleTarget(component, "message");
        setText(messageElement, message);
        if (messageElement instanceof Element) {
            messageElement.style.display = message.length > 0 ? "" : "none";
        }

        this.renderActions(component);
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
