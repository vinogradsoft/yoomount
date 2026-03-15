// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import {
    createComponentTemplatePreview,
    createCompositePreview,
    createHtmlFragmentPreview,
    createInlineSourceClonePreview
} from "../../src/dnd/DnDPreviewSpecFactory.js";

describe("DnDPreviewSpecFactory", () => {

    it("builds reusable inline source clone preview specs", () => {
        expect(createInlineSourceClonePreview({
            targetId: "tab-target:ctx-b",
            insert: "before-target",
            className: "tab-preview",
            anchorClosestRole: "tab-root",
            hideSourceInFlow: true
        })).toEqual({
            mode: "inline-source-clone",
            targetId: "tab-target:ctx-b",
            insert: "before-target",
            className: "tab-preview",
            hideSourceInFlow: true,
            anchorClosestRole: "tab-root"
        });
    });

    it("supports selector-based preview anchors", () => {
        expect(createInlineSourceClonePreview({
            targetSelector: "[id=\"slot-b\"]",
            insert: "before-target",
            className: "slot-preview"
        })).toEqual({
            mode: "inline-source-clone",
            targetSelector: "[id=\"slot-b\"]",
            insert: "before-target",
            className: "slot-preview",
            hideSourceInFlow: false
        });
    });

    it("renders component-template previews into html-fragment specs", () => {
        let preview = createComponentTemplatePreview({
            targetId: "pane:tab-strip",
            template: [
                '<div class="cmln-tab">',
                '  <div data-ym-role="tab-icon"></div>',
                '  <div data-ym-role="tab-title"></div>',
                '</div>'
            ].join(""),
            insert: "append-to-target",
            className: "workspace-tab-preview",
            decorate: (element) => {
                element.querySelector('[data-ym-role="tab-icon"]').textContent = "+";
                element.querySelector('[data-ym-role="tab-title"]').textContent = "Alpha";
            }
        });

        expect(preview.mode).toBe("html-fragment");
        expect(preview.targetId).toBe("pane:tab-strip");
        expect(preview.className).toBe("workspace-tab-preview");
        expect(preview.html).toContain("Alpha");
    });

    it("builds composite preview specs from reusable items", () => {
        let preview = createCompositePreview([
            createHtmlFragmentPreview({
                targetId: "pane:workspace",
                insert: "append-to-target",
                className: "workspace-preview",
                html: "<div>Workspace</div>"
            }),
            null
        ]);

        expect(preview).toEqual({
            mode: "composite",
            items: [
                {
                    mode: "html-fragment",
                    targetId: "pane:workspace",
                    insert: "append-to-target",
                    className: "workspace-preview",
                    html: "<div>Workspace</div>"
                }
            ]
        });
    });

});
