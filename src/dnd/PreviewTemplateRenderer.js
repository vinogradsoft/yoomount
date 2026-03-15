import {cloneTemplateElement} from "../components/ui/TemplateSupport";

function resolveTemplateSource({
    component = null,
    ui = null,
    template = null,
    variant = "root"
} = {}) {
    if (ui != null && typeof ui.getTemplate === "function") {
        let resolved = ui.getTemplate(component, {
            variant: variant,
            fallback: template
        });
        if (resolved != null) {
            return resolved;
        }
    }

    if (component != null && typeof component.getUI === "function") {
        let componentUi = component.getUI();
        if (componentUi != null && componentUi !== ui && typeof componentUi.getTemplate === "function") {
            let resolved = componentUi.getTemplate(component, {variant: variant});
            if (resolved != null) {
                return resolved;
            }
        }
    }

    return template;
}

export function renderPreviewTemplateHtml({
    component = null,
    ui = null,
    template = null,
    variant = "root",
    decorate = null
} = {}) {
    let source = resolveTemplateSource({
        component: component,
        ui: ui,
        template: template,
        variant: variant
    });
    let element = cloneTemplateElement(source);
    if (!(element instanceof Element)) {
        return null;
    }

    if (typeof decorate === "function") {
        decorate(element, {
            component: component,
            ui: ui,
            variant: variant
        });
    }

    return element.outerHTML;
}
