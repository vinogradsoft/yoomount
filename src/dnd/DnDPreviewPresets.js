import {
    createComponentTemplatePreview,
    createCompositePreview,
    createHtmlFragmentPreview,
    createInlineSourceClonePreview
} from "./DnDPreviewSpecFactory";

export function createLinearReorderPreview({
    position = "before",
    targetId = null,
    targetSelector = null,
    containerTargetId = null,
    containerTargetSelector = null,
    axis = "horizontal",
    className = "",
    anchorClosestRole = null,
    hideSourceInFlow = true
} = {}) {
    let isEnd = position === "end";
    let preview = createInlineSourceClonePreview({
        targetId: isEnd ? containerTargetId : targetId,
        targetSelector: isEnd ? containerTargetSelector : targetSelector,
        insert: isEnd ? "append-to-target" : "before-target",
        className: className,
        anchorClosestRole: isEnd ? null : anchorClosestRole,
        hideSourceInFlow: hideSourceInFlow === true,
        scrollIntoView: isEnd ? "end" : null
    });
    if (preview != null && isEnd && axis === "vertical") {
        preview.scrollAxis = "vertical";
    }
    return preview;
}

export function createTemplatePlaceholderCompositePreview({
    templateTargetId = null,
    templateTargetSelector = null,
    component = null,
    ui = null,
    template = null,
    templateVariant = "root",
    templateDecorate = null,
    templateFallbackHtml = null,
    templateInsert = "append-to-target",
    templateClassName = "",
    templateAnchorClosestRole = null,
    templateScrollIntoView = "end",
    placeholderTargetId = null,
    placeholderTargetSelector = null,
    placeholderHtml = null,
    placeholderInsert = "append-to-target",
    placeholderClassName = ""
} = {}) {
    let templatePreview = createComponentTemplatePreview({
            targetId: templateTargetId,
            targetSelector: templateTargetSelector,
            component: component,
            ui: ui,
            template: template,
            variant: templateVariant,
            decorate: templateDecorate,
            insert: templateInsert,
            className: templateClassName,
            anchorClosestRole: templateAnchorClosestRole,
            scrollIntoView: templateScrollIntoView
        });
    if (templatePreview == null && typeof templateFallbackHtml === "string" && templateFallbackHtml.trim().length > 0) {
        templatePreview = createHtmlFragmentPreview({
            targetId: templateTargetId,
            targetSelector: templateTargetSelector,
            insert: templateInsert,
            className: templateClassName,
            anchorClosestRole: templateAnchorClosestRole,
            scrollIntoView: templateScrollIntoView,
            html: templateFallbackHtml
        });
    }

    return createCompositePreview([
        templatePreview,
        createHtmlFragmentPreview({
            targetId: placeholderTargetId,
            targetSelector: placeholderTargetSelector,
            insert: placeholderInsert,
            className: placeholderClassName,
            html: placeholderHtml
        })
    ]);
}
