export function readTemplateVariant(owner, variant = "root") {
    if (owner == null || typeof owner !== "object") {
        return null;
    }

    let normalizedVariant = typeof variant === "string" && variant.length > 0
        ? variant
        : "root";

    if (normalizedVariant === "root") {
        return owner.template != null ? owner.template : null;
    }

    let variants = owner.templateVariants;
    if (variants instanceof Map) {
        return variants.get(normalizedVariant) || null;
    }

    if (variants != null && typeof variants === "object") {
        return variants[normalizedVariant] != null
            ? variants[normalizedVariant]
            : null;
    }

    return null;
}

export function cloneTemplateElement(templateSource) {
    if (templateSource == null) {
        return null;
    }

    if (templateSource instanceof Element) {
        return templateSource.cloneNode(true);
    }

    if (templateSource instanceof DocumentFragment) {
        let element = templateSource.firstElementChild;
        return element instanceof Element ? element.cloneNode(true) : null;
    }

    if (typeof templateSource.get === "function") {
        return cloneTemplateElement(templateSource.get());
    }

    if (typeof templateSource !== "string") {
        return null;
    }

    let html = templateSource.trim();
    if (html.length < 1 || typeof document === "undefined") {
        return null;
    }

    let template = document.createElement("template");
    template.innerHTML = html;
    let element = template.content.firstElementChild;
    return element instanceof Element ? element.cloneNode(true) : null;
}
