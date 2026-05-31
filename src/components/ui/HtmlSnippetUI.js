import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/html-snippet-container.html";
import {createRoleTemplate} from "./RoleTemplate";
import HtmlSnippetDraggableProgram from "../../dnd2/HtmlSnippetDraggableProgram";

var ui = null;

const HTML_SNIPPET_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        label: '[data-ym-role="html-snippet-label"]',
        description: '[data-ym-role="html-snippet-description"]',
        code: '[data-ym-role="html-snippet-code"]'
    },
    defaultRole: null,
    requiredRoles: [
        "html-snippet-root",
        "html-snippet-icon",
        "html-snippet-label",
        "html-snippet-description",
        "html-snippet-code"
    ]
});

function compactCodePreview(html) {
    return typeof html === "string" && html.length > 0
        ? html.replace(/\s+/g, " ").trim()
        : "";
}

export default class HtmlSnippetUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new HtmlSnippetUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return HTML_SNIPPET_ROLE_TEMPLATE;
    }

    createHtml(component) {
        super.createHtml(component);
        component.setDraggableProgram(new HtmlSnippetDraggableProgram());
        this.transform(component);
    }

    transform(component) {
        let root = this.resolveElement(component);
        let label = this.resolveRoleTarget(component, "label");
        let description = this.resolveRoleTarget(component, "description");
        let code = this.resolveRoleTarget(component, "code");
        if (!(root instanceof Element)
            || !(label instanceof Element)
            || !(description instanceof Element)
            || !(code instanceof Element)) {
            return;
        }

        let descriptionText = typeof component.getDescription === "function" ? component.getDescription() : "";
        let codeText = compactCodePreview(typeof component.getSnippetHtml === "function" ? component.getSnippetHtml() : "");
        root.setAttribute("title", typeof component.getSnippetText === "function" ? component.getSnippetText() : "");
        root.setAttribute("data-ym-state-has-html", codeText.length > 0 ? "true" : "false");
        label.textContent = typeof component.getLabel === "function" ? component.getLabel() : "";
        description.textContent = descriptionText;
        code.textContent = codeText.length > 0 ? codeText : "No HTML payload";
    }

}
