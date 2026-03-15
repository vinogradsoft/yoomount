import {renderPreviewTemplateHtml} from "./PreviewTemplateRenderer";

function normalizeTargetId(targetId) {
    return typeof targetId === "string" && targetId.length > 0
        ? targetId
        : null;
}

function normalizeTargetSelector(selector) {
    return typeof selector === "string" && selector.trim().length > 0
        ? selector.trim()
        : null;
}

function withOptionalValue(target, key, value, predicate = (current) => current != null) {
    if (predicate(value)) {
        target[key] = value;
    }
    return target;
}

export function createInlineSourceClonePreview({
    targetId = null,
    targetSelector = null,
    insert = "before-target",
    className = "",
    anchorClosestRole = null,
    hideSourceInFlow = false,
    scrollIntoView = null
} = {}) {
    let normalizedTargetId = normalizeTargetId(targetId);
    let normalizedTargetSelector = normalizeTargetSelector(targetSelector);
    if (normalizedTargetId == null && normalizedTargetSelector == null) {
        return null;
    }

    let preview = {
        mode: "inline-source-clone",
        insert: insert,
        className: className,
        hideSourceInFlow: hideSourceInFlow === true
    };

    withOptionalValue(preview, "targetId", normalizedTargetId, (value) => typeof value === "string");
    withOptionalValue(preview, "targetSelector", normalizedTargetSelector, (value) => typeof value === "string");

    withOptionalValue(preview, "anchorClosestRole", anchorClosestRole, (value) => typeof value === "string");
    withOptionalValue(preview, "scrollIntoView", scrollIntoView, (value) => typeof value === "string");
    return preview;
}

export function createHtmlFragmentPreview({
    targetId = null,
    targetSelector = null,
    html = null,
    insert = "before-target",
    className = "",
    anchorClosestRole = null,
    scrollIntoView = null
} = {}) {
    let normalizedTargetId = normalizeTargetId(targetId);
    let normalizedTargetSelector = normalizeTargetSelector(targetSelector);
    if ((normalizedTargetId == null && normalizedTargetSelector == null)
        || typeof html !== "string"
        || html.trim().length < 1) {
        return null;
    }

    let preview = {
        mode: "html-fragment",
        insert: insert,
        className: className,
        html: html
    };

    withOptionalValue(preview, "targetId", normalizedTargetId, (value) => typeof value === "string");
    withOptionalValue(preview, "targetSelector", normalizedTargetSelector, (value) => typeof value === "string");

    withOptionalValue(preview, "anchorClosestRole", anchorClosestRole, (value) => typeof value === "string");
    withOptionalValue(preview, "scrollIntoView", scrollIntoView, (value) => typeof value === "string");
    return preview;
}

export function createComponentTemplatePreview({
    targetId = null,
    targetSelector = null,
    component = null,
    ui = null,
    template = null,
    variant = "root",
    decorate = null,
    insert = "before-target",
    className = "",
    anchorClosestRole = null,
    scrollIntoView = null
} = {}) {
    let html = renderPreviewTemplateHtml({
        component: component,
        ui: ui,
        template: template,
        variant: variant,
        decorate: decorate
    });
    if (typeof html !== "string" || html.length < 1) {
        return null;
    }

    return createHtmlFragmentPreview({
        targetId: targetId,
        targetSelector: targetSelector,
        html: html,
        insert: insert,
        className: className,
        anchorClosestRole: anchorClosestRole,
        scrollIntoView: scrollIntoView
    });
}

export function createCompositePreview(items = []) {
    let normalized = Array.isArray(items)
        ? items.filter((item) => item != null && typeof item === "object")
        : [];

    if (normalized.length < 1) {
        return null;
    }

    return {
        mode: "composite",
        items: normalized
    };
}
