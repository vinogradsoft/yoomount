import DraggableProgram from "./DraggableProgram";

export const HTML_SNIPPET_DND_NAME = "html-snippet";
export const HTML_SNIPPET_HTML_FORMAT = "text/html";
export const HTML_SNIPPET_TEXT_FORMAT = "text/plain";

export default class HtmlSnippetDraggableProgram extends DraggableProgram {

    constructor() {
        super(HTML_SNIPPET_DND_NAME);
    }

    getDataTransferFormats() {
        return [
            HTML_SNIPPET_HTML_FORMAT,
            HTML_SNIPPET_TEXT_FORMAT
        ];
    }

    dragCondition() {
        return true;
    }

    usesPlatformGhost() {
        return false;
    }

    convertFormat(draggableComponent, format) {
        if (format === HTML_SNIPPET_HTML_FORMAT) {
            return typeof draggableComponent.getSnippetHtml === "function"
                ? draggableComponent.getSnippetHtml()
                : "";
        }
        if (format === HTML_SNIPPET_TEXT_FORMAT) {
            return typeof draggableComponent.getSnippetText === "function"
                ? draggableComponent.getSnippetText()
                : "";
        }

        return null;
    }

    createGhost(draggableComponent) {
        let element = draggableComponent.getHtml().get().cloneNode(true);
        element.classList.add("studio-html-snippet--ghost");
        return {
            default: element,
            draggable: element
        };
    }

}
