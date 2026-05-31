import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/html-selection-inspector-container.html";
import {createRoleTemplate} from "./RoleTemplate";

const HTML_SELECTION_INSPECTOR_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        empty: '[data-ym-role="html-selection-inspector-empty"]',
        content: '[data-ym-role="html-selection-inspector-content"]',
        summary: '[data-ym-role="html-selection-inspector-summary"]',
        patch: '[data-ym-role="html-selection-inspector-patch"]',
        attributeControls: '[data-ym-role="html-selection-inspector-attribute-controls"]',
        apply: '[data-ym-role="html-selection-inspector-apply"]',
        fields: '[data-ym-role="html-selection-inspector-fields"]'
    },
    defaultRole: "content",
    requiredRoles: [
        "html-selection-inspector-root",
        "html-selection-inspector-empty",
        "html-selection-inspector-content",
        "html-selection-inspector-summary",
        "html-selection-inspector-patch",
        "html-selection-inspector-attribute-controls",
        "html-selection-inspector-apply",
        "html-selection-inspector-fields"
    ]
});

const HTML_SELECTION_INSPECTOR_UI_STATE = new WeakMap();

function clearElement(element) {
    while (element.firstChild != null) {
        element.removeChild(element.firstChild);
    }
}

function stringifyValue(value) {
    if (Array.isArray(value)) {
        return value.join(" / ");
    }
    if (value != null && typeof value === "object") {
        return JSON.stringify(value);
    }
    return value == null ? "" : String(value);
}

function appendField(documentRef, fieldsElement, label, value) {
    let stringValue = stringifyValue(value);
    if (stringValue.length < 1) {
        return;
    }

    let item = documentRef.createElement("div");
    item.className = "studio-html-selection-inspector__field";
    item.setAttribute("data-ym-role", "html-selection-inspector-field");

    let key = documentRef.createElement("dt");
    key.className = "studio-html-selection-inspector__field-key";
    key.textContent = label;

    let text = documentRef.createElement("dd");
    text.className = "studio-html-selection-inspector__field-value";
    text.textContent = stringValue;

    item.appendChild(key);
    item.appendChild(text);
    fieldsElement.appendChild(item);
}

function createSummary(nodeDescriptor = null) {
    if (nodeDescriptor == null) {
        return "";
    }

    let tagName = typeof nodeDescriptor.tagName === "string" && nodeDescriptor.tagName.length > 0
        ? nodeDescriptor.tagName
        : "node";
    let nodeId = typeof nodeDescriptor.nodeId === "string" && nodeDescriptor.nodeId.length > 0
        ? nodeDescriptor.nodeId
        : null;
    return nodeId != null ? "<" + tagName + "> #" + nodeId : "<" + tagName + ">";
}

function resolveAttributeValue(attributes = {}, attribute = null) {
    if (attributes == null || typeof attributes !== "object" || typeof attribute !== "string") {
        return "";
    }

    return typeof attributes[attribute] === "string"
        ? attributes[attribute]
        : "";
}

function renderAttributeControls(documentRef, containerElement, controls = [], attributes = {}, patchable = false) {
    clearElement(containerElement);

    if (!Array.isArray(controls) || controls.length < 1) {
        return;
    }

    for (let i = 0; i < controls.length; i++) {
        let control = controls[i];
        if (control == null || typeof control.attribute !== "string" || control.attribute.length < 1) {
            continue;
        }

        let row = documentRef.createElement("label");
        row.className = "studio-html-selection-inspector__patch-control";
        row.setAttribute("data-ym-role", "html-selection-inspector-attribute-control");
        row.setAttribute("data-ym-attribute-name", control.attribute);

        let label = documentRef.createElement("span");
        label.className = "studio-html-selection-inspector__patch-label";
        label.textContent = typeof control.label === "string" && control.label.length > 0
            ? control.label
            : control.attribute;

        let input = documentRef.createElement("input");
        input.className = "studio-html-selection-inspector__patch-input";
        input.setAttribute("data-ym-role", "html-selection-inspector-attribute-value");
        input.setAttribute("data-ym-attribute-name", control.attribute);
        input.setAttribute("data-dnd-no-drag", "");
        input.type = "text";
        input.name = control.attribute;
        input.autocomplete = "off";
        input.spellcheck = false;
        input.placeholder = typeof control.placeholder === "string" && control.placeholder.length > 0
            ? control.placeholder
            : control.attribute;
        input.value = resolveAttributeValue(attributes, control.attribute);
        input.disabled = !patchable;

        row.appendChild(label);
        row.appendChild(input);
        containerElement.appendChild(row);
    }
}

var ui = null;
export default class HtmlSelectionInspectorUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new HtmlSelectionInspectorUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return HTML_SELECTION_INSPECTOR_ROLE_TEMPLATE;
    }

    installDomListeners(component) {
        this.uninstallDomListeners(component);

        let root = this.resolveElement(component);
        let patchElement = this.resolveRoleTarget(component, "patch");
        if (!(root instanceof Element) || !(patchElement instanceof Element)) {
            return;
        }

        let submitHandler = (event) => {
            event.preventDefault();
            event.stopPropagation();
            this.submitPatch(component);
        };
        patchElement.addEventListener("submit", submitHandler);
        HTML_SELECTION_INSPECTOR_UI_STATE.set(component, {
            patchElement: patchElement,
            submitHandler: submitHandler
        });
    }

    uninstallDomListeners(component) {
        let entry = HTML_SELECTION_INSPECTOR_UI_STATE.get(component);
        if (entry == null) {
            return;
        }
        if (entry.patchElement instanceof Element && typeof entry.submitHandler === "function") {
            entry.patchElement.removeEventListener("submit", entry.submitHandler);
        }
        HTML_SELECTION_INSPECTOR_UI_STATE.delete(component);
    }

    submitPatch(component) {
        let patchElement = this.resolveRoleTarget(component, "patch");
        if (!(patchElement instanceof Element)
            || component == null
            || typeof component.requestPatchSelectedAttributeControls !== "function") {
            return false;
        }

        let values = {};
        let inputs = patchElement.querySelectorAll('[data-ym-role="html-selection-inspector-attribute-value"][data-ym-attribute-name]');
        for (let i = 0; i < inputs.length; i++) {
            let input = inputs[i];
            if (input instanceof HTMLInputElement && input.disabled !== true) {
                let attribute = input.getAttribute("data-ym-attribute-name");
                if (typeof attribute === "string" && attribute.length > 0) {
                    values[attribute] = input.value;
                }
            }
        }
        return component.requestPatchSelectedAttributeControls(values);
    }

    transform(component) {
        let root = this.resolveElement(component);
        let emptyElement = this.resolveRoleTarget(component, "empty");
        let contentElement = this.resolveRoleTarget(component, "content");
        let summaryElement = this.resolveRoleTarget(component, "summary");
        let patchElement = this.resolveRoleTarget(component, "patch");
        let attributeControlsElement = this.resolveRoleTarget(component, "attributeControls");
        let applyElement = this.resolveRoleTarget(component, "apply");
        let fieldsElement = this.resolveRoleTarget(component, "fields");
        if (!(root instanceof Element) || !(emptyElement instanceof Element)
            || !(contentElement instanceof Element) || !(summaryElement instanceof Element)
            || !(patchElement instanceof Element) || !(attributeControlsElement instanceof Element)
            || !(applyElement instanceof HTMLButtonElement) || !(fieldsElement instanceof Element)) {
            return;
        }

        let selectionDescriptor = component != null && typeof component.getSelectionDescriptor === "function"
            ? component.getSelectionDescriptor()
            : null;
        let nodeDescriptor = selectionDescriptor != null ? selectionDescriptor.nodeDescriptor : null;
        let hasSelection = nodeDescriptor != null;
        let controls = component != null && typeof component.getAttributeControls === "function"
            ? component.getAttributeControls()
            : [];
        let hasControls = controls.length > 0;
        let patchable = hasSelection && component != null && typeof component.canPatchAttributeControls === "function"
            ? component.canPatchAttributeControls()
            : false;
        let documentRef = fieldsElement.ownerDocument || document;

        root.setAttribute("data-ym-state-empty", hasSelection ? "false" : "true");
        root.setAttribute("data-ym-state-patchable", patchable ? "true" : "false");
        root.setAttribute("data-ym-state-has-attribute-controls", hasControls ? "true" : "false");
        if (selectionDescriptor != null && typeof selectionDescriptor.nodeId === "string") {
            root.setAttribute("data-ym-selected-node-id", selectionDescriptor.nodeId);
        } else {
            root.removeAttribute("data-ym-selected-node-id");
        }

        emptyElement.hidden = hasSelection;
        contentElement.hidden = !hasSelection;
        summaryElement.textContent = createSummary(nodeDescriptor);
        patchElement.hidden = !hasSelection || !hasControls;
        applyElement.disabled = !patchable;
        clearElement(attributeControlsElement);
        clearElement(fieldsElement);

        if (!hasSelection) {
            return;
        }

        let attributes = nodeDescriptor.attributes != null && typeof nodeDescriptor.attributes === "object"
            ? nodeDescriptor.attributes
            : {};
        renderAttributeControls(documentRef, attributeControlsElement, controls, attributes, patchable);

        appendField(documentRef, fieldsElement, "nodeId", nodeDescriptor.nodeId);
        appendField(documentRef, fieldsElement, "tag", nodeDescriptor.tagName);
        appendField(documentRef, fieldsElement, "parent", nodeDescriptor.parentNodeId);
        appendField(documentRef, fieldsElement, "path", nodeDescriptor.path);
        appendField(documentRef, fieldsElement, "viewport", selectionDescriptor.viewportId);
        appendField(documentRef, fieldsElement, "resource", selectionDescriptor.resourceUri);
        appendField(documentRef, fieldsElement, "text", nodeDescriptor.textContent);
        appendField(documentRef, fieldsElement, "attributes", attributes);
    }
}
