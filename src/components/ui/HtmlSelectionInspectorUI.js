import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/html-selection-inspector-container.html";
import {createRoleTemplate} from "./RoleTemplate";

const HTML_SELECTION_INSPECTOR_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        empty: '[data-ym-role="html-selection-inspector-empty"]',
        content: '[data-ym-role="html-selection-inspector-content"]',
        summary: '[data-ym-role="html-selection-inspector-summary"]',
        fields: '[data-ym-role="html-selection-inspector-fields"]'
    },
    defaultRole: "content",
    requiredRoles: [
        "html-selection-inspector-root",
        "html-selection-inspector-empty",
        "html-selection-inspector-content",
        "html-selection-inspector-summary",
        "html-selection-inspector-fields"
    ]
});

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

    transform(component) {
        let root = this.resolveElement(component);
        let emptyElement = this.resolveRoleTarget(component, "empty");
        let contentElement = this.resolveRoleTarget(component, "content");
        let summaryElement = this.resolveRoleTarget(component, "summary");
        let fieldsElement = this.resolveRoleTarget(component, "fields");
        if (!(root instanceof Element) || !(emptyElement instanceof Element)
            || !(contentElement instanceof Element) || !(summaryElement instanceof Element)
            || !(fieldsElement instanceof Element)) {
            return;
        }

        let selectionDescriptor = component != null && typeof component.getSelectionDescriptor === "function"
            ? component.getSelectionDescriptor()
            : null;
        let nodeDescriptor = selectionDescriptor != null ? selectionDescriptor.nodeDescriptor : null;
        let hasSelection = nodeDescriptor != null;
        let documentRef = fieldsElement.ownerDocument || document;

        root.setAttribute("data-ym-state-empty", hasSelection ? "false" : "true");
        if (selectionDescriptor != null && typeof selectionDescriptor.nodeId === "string") {
            root.setAttribute("data-ym-selected-node-id", selectionDescriptor.nodeId);
        } else {
            root.removeAttribute("data-ym-selected-node-id");
        }

        emptyElement.hidden = hasSelection;
        contentElement.hidden = !hasSelection;
        summaryElement.textContent = createSummary(nodeDescriptor);
        clearElement(fieldsElement);

        if (!hasSelection) {
            return;
        }

        appendField(documentRef, fieldsElement, "nodeId", nodeDescriptor.nodeId);
        appendField(documentRef, fieldsElement, "tag", nodeDescriptor.tagName);
        appendField(documentRef, fieldsElement, "parent", nodeDescriptor.parentNodeId);
        appendField(documentRef, fieldsElement, "path", nodeDescriptor.path);
        appendField(documentRef, fieldsElement, "viewport", selectionDescriptor.viewportId);
        appendField(documentRef, fieldsElement, "resource", selectionDescriptor.resourceUri);
        appendField(documentRef, fieldsElement, "text", nodeDescriptor.textContent);
        appendField(documentRef, fieldsElement, "attributes", nodeDescriptor.attributes);
    }
}
