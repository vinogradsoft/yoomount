import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/html-surface-container.html";
import {createRoleTemplate} from "./RoleTemplate";

const HTML_SURFACE_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        frame: '[data-ym-role="html-surface-frame"]',
        overlay: '[data-ym-role="html-surface-overlay"]',
        selection: '[data-ym-role="html-surface-selection"]'
    },
    defaultRole: null,
    requiredRoles: [
        "html-surface-root",
        "html-surface-frame",
        "html-surface-overlay",
        "html-surface-selection"
    ]
});

const HTML_SURFACE_UI_STATE = new WeakMap();

function isElementLike(value) {
    return value != null && value.nodeType === 1;
}

function resolveNodeElementFromTarget(target) {
    let node = isElementLike(target) ? target : null;
    while (node != null && isElementLike(node)) {
        if (typeof node.getAttribute === "function") {
            let nodeId = node.getAttribute("data-ym-node-id");
            if (typeof nodeId === "string" && nodeId.length > 0) {
                return node;
            }
        }
        node = node.parentElement;
    }
    return null;
}

function findNodeElementById(documentRef, nodeId) {
    if (documentRef == null || typeof documentRef.querySelectorAll !== "function"
        || typeof nodeId !== "string" || nodeId.length < 1) {
        return null;
    }

    let candidates = documentRef.querySelectorAll("[data-ym-node-id]");
    for (let i = 0; i < candidates.length; i++) {
        if (candidates[i].getAttribute("data-ym-node-id") === nodeId) {
            return candidates[i];
        }
    }
    return null;
}

function getFrameDocument(frame) {
    try {
        return frame != null && frame.contentDocument != null
            ? frame.contentDocument
            : null;
    } catch (error) {
        return null;
    }
}

function getFrameWindow(frame) {
    try {
        return frame != null && frame.contentWindow != null
            ? frame.contentWindow
            : null;
    } catch (error) {
        return null;
    }
}

function clearElementVisual(element) {
    if (!(element instanceof Element)) {
        return;
    }
    element.style.display = "none";
    element.style.transform = "";
    element.style.width = "";
    element.style.height = "";
    element.removeAttribute("data-ym-selected-node-id");
}

function createSandboxValue(component) {
    let tokens = ["allow-same-origin"];
    let allowScripts = component != null && typeof component.allowsScripts === "function"
        ? component.allowsScripts()
        : false;
    if (allowScripts === true) {
        tokens.push("allow-scripts");
    }
    return tokens.join(" ");
}

var ui = null;
export default class HtmlSurfaceUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new HtmlSurfaceUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return HTML_SURFACE_ROLE_TEMPLATE;
    }

    installDomListeners(component) {
        this.uninstallDomListeners(component);

        let frame = this.resolveRoleTarget(component, "frame");
        if (!(frame instanceof HTMLIFrameElement)) {
            return;
        }

        let loadHandler = () => {
            this.installFrameDocumentListeners(component);
            this.syncSelectionOverlay(component);
        };

        frame.addEventListener("load", loadHandler);
        HTML_SURFACE_UI_STATE.set(component, {
            frame: frame,
            loadHandler: loadHandler,
            document: null,
            documentClickHandler: null,
            documentScrollHandler: null,
            window: null,
            windowScrollHandler: null,
            lastDocumentHtml: null
        });
        this.installFrameDocumentListeners(component);
    }

    uninstallDomListeners(component) {
        let entry = HTML_SURFACE_UI_STATE.get(component);
        if (entry == null) {
            return;
        }

        if (entry.frame instanceof HTMLIFrameElement && typeof entry.loadHandler === "function") {
            entry.frame.removeEventListener("load", entry.loadHandler);
        }
        this.uninstallFrameDocumentListeners(entry);
        HTML_SURFACE_UI_STATE.delete(component);
    }

    transform(component) {
        let root = this.resolveElement(component);
        let frame = this.resolveRoleTarget(component, "frame");
        if (!(root instanceof Element) || !(frame instanceof HTMLIFrameElement)
            || typeof component.getDocumentHtml !== "function") {
            return;
        }

        let selectedNodeId = typeof component.getSelectedNodeId === "function"
            ? component.getSelectedNodeId()
            : null;
        let viewportId = typeof component.getViewportId === "function"
            ? component.getViewportId()
            : null;
        let resourceUri = typeof component.getResourceUri === "function"
            ? component.getResourceUri()
            : null;

        this.syncRootState(root, selectedNodeId, viewportId, resourceUri);
        this.syncSandbox(component, frame);
        this.syncFrameContent(component, frame, component.getDocumentHtml());
        this.syncSelectionOverlay(component);
    }

    syncRootState(root, selectedNodeId, viewportId, resourceUri) {
        if (selectedNodeId != null) {
            root.setAttribute("data-ym-selected-node-id", selectedNodeId);
        } else {
            root.removeAttribute("data-ym-selected-node-id");
        }

        if (viewportId != null) {
            root.setAttribute("data-ym-viewport-id", viewportId);
        } else {
            root.removeAttribute("data-ym-viewport-id");
        }

        if (resourceUri != null) {
            root.setAttribute("data-ym-resource-uri", resourceUri);
        } else {
            root.removeAttribute("data-ym-resource-uri");
        }
    }

    syncSandbox(component, frame) {
        if (!(frame instanceof HTMLIFrameElement)) {
            return false;
        }

        let sandbox = createSandboxValue(component);
        if (frame.getAttribute("sandbox") === sandbox) {
            return false;
        }
        frame.setAttribute("sandbox", sandbox);
        return true;
    }

    syncFrameContent(component, frame, documentHtml) {
        let entry = HTML_SURFACE_UI_STATE.get(component);
        let html = typeof documentHtml === "string" ? documentHtml : "";
        if (entry != null && entry.lastDocumentHtml === html) {
            return;
        }

        if (typeof frame.srcdoc === "string") {
            frame.srcdoc = html;
        }
        frame.setAttribute("srcdoc", html);

        let frameDocument = getFrameDocument(frame);
        if (frameDocument != null && typeof frameDocument.open === "function") {
            try {
                frameDocument.open();
                frameDocument.write(html);
                frameDocument.close();
            } catch (error) {
                // Cross-document writes can be refused by the browser; srcdoc remains the fallback.
            }
        }

        if (entry != null) {
            entry.lastDocumentHtml = html;
            this.installFrameDocumentListeners(component);
        }
    }

    installFrameDocumentListeners(component) {
        let entry = HTML_SURFACE_UI_STATE.get(component);
        if (entry == null || !(entry.frame instanceof HTMLIFrameElement)) {
            return;
        }

        this.uninstallFrameDocumentListeners(entry);

        let frameDocument = getFrameDocument(entry.frame);
        if (frameDocument == null) {
            return;
        }

        let clickHandler = (event) => {
            let nodeElement = resolveNodeElementFromTarget(event.target);
            if (nodeElement != null) {
                let nodeId = nodeElement.getAttribute("data-ym-node-id");
                if (typeof nodeId === "string" && nodeId.length > 0
                    && typeof component.requestSelectNode === "function") {
                    event.preventDefault();
                    component.requestSelectNode(nodeId);
                }
                return;
            }

            if (typeof component.requestClearSelection === "function") {
                component.requestClearSelection();
            }
        };

        let scrollHandler = () => {
            this.syncSelectionOverlay(component);
        };

        frameDocument.addEventListener("click", clickHandler, true);
        frameDocument.addEventListener("scroll", scrollHandler, true);

        let frameWindow = getFrameWindow(entry.frame);
        if (frameWindow != null && typeof frameWindow.addEventListener === "function") {
            frameWindow.addEventListener("scroll", scrollHandler, true);
        }

        entry.document = frameDocument;
        entry.documentClickHandler = clickHandler;
        entry.documentScrollHandler = scrollHandler;
        entry.window = frameWindow;
        entry.windowScrollHandler = scrollHandler;
    }

    uninstallFrameDocumentListeners(entry) {
        if (entry == null) {
            return;
        }

        if (entry.document != null) {
            if (typeof entry.documentClickHandler === "function") {
                entry.document.removeEventListener("click", entry.documentClickHandler, true);
            }
            if (typeof entry.documentScrollHandler === "function") {
                entry.document.removeEventListener("scroll", entry.documentScrollHandler, true);
            }
        }
        if (entry.window != null && typeof entry.window.removeEventListener === "function"
            && typeof entry.windowScrollHandler === "function") {
            entry.window.removeEventListener("scroll", entry.windowScrollHandler, true);
        }

        entry.document = null;
        entry.documentClickHandler = null;
        entry.documentScrollHandler = null;
        entry.window = null;
        entry.windowScrollHandler = null;
    }

    syncSelectionOverlay(component) {
        let frame = this.resolveRoleTarget(component, "frame");
        let selection = this.resolveRoleTarget(component, "selection");
        if (!(frame instanceof HTMLIFrameElement) || !(selection instanceof Element)
            || typeof component.getSelectedNodeId !== "function") {
            return false;
        }

        let selectedNodeId = component.getSelectedNodeId();
        if (selectedNodeId == null) {
            clearElementVisual(selection);
            return false;
        }

        let frameDocument = getFrameDocument(frame);
        let nodeElement = findNodeElementById(frameDocument, selectedNodeId);
        if (nodeElement == null || typeof nodeElement.getBoundingClientRect !== "function") {
            clearElementVisual(selection);
            return false;
        }

        let frameRect = frame.getBoundingClientRect();
        let nodeRect = nodeElement.getBoundingClientRect();
        let left = nodeRect.left - frameRect.left;
        let top = nodeRect.top - frameRect.top;

        selection.style.display = "";
        selection.style.transform = "translate(" + left + "px, " + top + "px)";
        selection.style.width = Math.max(0, nodeRect.width) + "px";
        selection.style.height = Math.max(0, nodeRect.height) + "px";
        selection.setAttribute("data-ym-selected-node-id", selectedNodeId);
        return true;
    }
}
