// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import {
    createLinearReorderPreview,
    createTemplatePlaceholderCompositePreview
} from "../../src/dnd/DnDPreviewPresets.js";

describe("DnDPreviewPresets", () => {

    it("builds end-of-strip linear reorder preview from one preset", () => {
        expect(createLinearReorderPreview({
            position: "end",
            targetId: "pane:tab-end",
            containerTargetId: "pane:tab-strip",
            className: "tab-preview",
            anchorClosestRole: "tab-root",
            hideSourceInFlow: true
        })).toEqual({
            mode: "inline-source-clone",
            targetId: "pane:tab-strip",
            insert: "append-to-target",
            className: "tab-preview",
            hideSourceInFlow: true,
            scrollIntoView: "end"
        });
    });

    it("adds vertical scroll metadata for end-of-list reorder preview", () => {
        expect(createLinearReorderPreview({
            position: "end",
            targetId: "palettes:end",
            containerTargetId: "palettes:list",
            axis: "vertical",
            className: "slot-preview",
            hideSourceInFlow: true
        })).toEqual({
            mode: "inline-source-clone",
            targetId: "palettes:list",
            insert: "append-to-target",
            className: "slot-preview",
            hideSourceInFlow: true,
            scrollIntoView: "end",
            scrollAxis: "vertical"
        });
    });

    it("builds composite template plus placeholder preview with fallback", () => {
        let preview = createTemplatePlaceholderCompositePreview({
            templateTargetId: "pane:tab-strip",
            template: [
                '<div class="cmln-tab">',
                '  <div data-ym-role="tab-icon"></div>',
                '  <div data-ym-role="tab-title"></div>',
                '</div>'
            ].join(""),
            templateFallbackHtml: "<div class=\"fallback-tab\">Fallback</div>",
            templateClassName: "workspace-tab-preview",
            templateDecorate: (element) => {
                element.querySelector('[data-ym-role="tab-icon"]').textContent = "+";
                element.querySelector('[data-ym-role="tab-title"]').textContent = "Alpha";
            },
            placeholderTargetId: "pane:workspace",
            placeholderClassName: "workspace-preview",
            placeholderHtml: "<div>Workspace</div>"
        });

        expect(preview.mode).toBe("composite");
        expect(preview.items).toHaveLength(2);
        expect(preview.items[0].targetId).toBe("pane:tab-strip");
        expect(preview.items[0].html).toContain("Alpha");
        expect(preview.items[1]).toEqual({
            mode: "html-fragment",
            targetId: "pane:workspace",
            insert: "append-to-target",
            className: "workspace-preview",
            html: "<div>Workspace</div>"
        });
    });

});
