// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import FrameEnvironment from "../../src/bootstrap/FrameEnvironment.js";
import HtmlSnippet from "../../src/components/HtmlSnippet.js";
import {
    createHtmlSnippetStateConfig,
    normalizeHtmlSnippetLabel
} from "../../src/components/HtmlSnippetModel.js";
import HtmlSnippetDraggableProgram, {
    HTML_SNIPPET_DND_NAME,
    HTML_SNIPPET_HTML_FORMAT,
    HTML_SNIPPET_TEXT_FORMAT
} from "../../src/dnd2/HtmlSnippetDraggableProgram.js";

function getRoot(component) {
    return component.getHtml().get();
}

function getRole(root, role) {
    return root.querySelector('[data-ym-role="' + role + '"]');
}

describe("HtmlSnippet", () => {

    it("stores snippet state and renders a draggable palette item", () => {
        let component = new HtmlSnippet({
            label: "Hero block",
            description: "Landing section",
            html: "<section><h1>Hello</h1></section>",
            text: "Hello"
        });
        let root = getRoot(component);

        expect(component.getName()).toBe("HtmlSnippet");
        expect(component.getLabel()).toBe("Hero block");
        expect(component.getSnippetHtml()).toBe("<section><h1>Hello</h1></section>");
        expect(component.getSnippetText()).toBe("Hello");
        expect(component.getDraggableProgram()).toBeInstanceOf(HtmlSnippetDraggableProgram);
        expect(root.hasAttribute("data-dnd-draggable")).toBe(true);
        expect(root.getAttribute("draggable")).toBe("true");
        expect(getRole(root, "html-snippet-label").textContent).toBe("Hero block");
        expect(getRole(root, "html-snippet-description").textContent).toBe("Landing section");
        expect(getRole(root, "html-snippet-code").textContent).toBe("<section><h1>Hello</h1></section>");
    });

    it("builds from layout state and serializes only configured values", () => {
        let environment = new FrameEnvironment();
        let component = new HtmlSnippet();

        environment.setDefinition({
            state: {
                label: "Card",
                html: "<article>Card</article>"
            }
        });
        component.buildFromEnvironment(environment);

        expect(component.getLabel()).toBe("Card");
        expect(component.getSnippetHtml()).toBe("<article>Card</article>");
        expect(component.getSnippetText()).toBe("<article>Card</article>");
        expect(component.toConfig().state).toEqual({
            label: "Card",
            html: "<article>Card</article>"
        });
    });

    it("exports native browser drag formats without using DOM details", () => {
        let component = new HtmlSnippet({
            label: "Button",
            html: "<button>Save</button>",
            text: "Save"
        });
        let program = component.getDraggableProgram();

        expect(program.getName()).toBe(HTML_SNIPPET_DND_NAME);
        expect(program.getDataTransferFormats(component)).toEqual([
            HTML_SNIPPET_HTML_FORMAT,
            HTML_SNIPPET_TEXT_FORMAT
        ]);
        expect(program.usesPlatformGhost(component)).toBe(false);
        expect(program.convertFormat(component, HTML_SNIPPET_HTML_FORMAT)).toBe("<button>Save</button>");
        expect(program.convertFormat(component, HTML_SNIPPET_TEXT_FORMAT)).toBe("Save");
        expect(program.convertFormat(component, HTML_SNIPPET_DND_NAME)).toBeNull();
    });

    it("normalizes public state helper input", () => {
        expect(normalizeHtmlSnippetLabel("  Banner  ")).toBe("Banner");
        expect(createHtmlSnippetStateConfig({
            label: "Snippet",
            description: "Example",
            html: "<div>Example</div>",
            text: "Example"
        })).toEqual({
            label: "Snippet",
            description: "Example",
            html: "<div>Example</div>",
            text: "Example"
        });
    });

});
