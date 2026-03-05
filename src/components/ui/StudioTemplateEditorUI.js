import ComponentUI from "./ComponentUI";
import $ from "../../utils/DOMUtils.js";

function resolveElement(component) {
    let documentElement = document.getElementById(component.getID());
    if (documentElement != null) {
        return documentElement;
    }

    let html = component.getHtml();
    if (html != null && typeof html.get === "function") {
        return html.get();
    }

    return null;
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatJson(value) {
    return escapeHtml(JSON.stringify(value, null, 2));
}

export default class StudioTemplateEditorUI extends ComponentUI {

    constructor() {
        super();
        this.handlers = new WeakMap();
    }

    static createUi() {
        return new StudioTemplateEditorUI();
    }

    installUI(component) {
        component.addComponentChangeListener(this);
        component.addDocumentChangedListener(this.handler);
        let id = this.createId();
        component.setID("cmln-" + id);
        this.installListeners(component);
        this.createHtml(component);
        if (component.visible) {
            component.fireComponentVisible();
        } else {
            component.fireComponentHide();
        }
    }

    uninstallUI(component) {
        component.removeComponentChangeListener(this);
        component.removeDocumentChangedListener(this.handler);
        this.uninstallListeners(component);
    }

    createHtml(component) {
        component.html = $('<div class="cmln-studio-editor"></div>').attr("id", component.getID());
        this.render(component);
    }

    htmlInserted(component) {
        let root = resolveElement(component);
        if (root == null) {
            return;
        }

        let clickHandler = this.createClickHandler(component);
        let inputHandler = this.createInputHandler(component);

        root.addEventListener("click", clickHandler);
        root.addEventListener("input", inputHandler);
        this.handlers.set(root, {
            clickHandler: clickHandler,
            inputHandler: inputHandler
        });
        this.render(component);
    }

    htmlRemoved(component) {
        let root = resolveElement(component);
        if (root == null) {
            component.detachCanvasIframe();
            return;
        }

        let handlers = this.handlers.get(root);
        if (handlers != null) {
            root.removeEventListener("click", handlers.clickHandler);
            root.removeEventListener("input", handlers.inputHandler);
            this.handlers.delete(root);
        }
        component.detachCanvasIframe();
    }

    componentVisible(event) {
        super.componentVisible(event);
        this.render(event.getSource());
    }

    render(component) {
        let root = resolveElement(component);
        if (root == null) {
            return;
        }

        let state = component.getViewState();
        let history = component.getHistoryInfo();
        let mode = component.getMode();
        let hasContext = state != null;

        if (!hasContext) {
            root.innerHTML = ""
                + '<div class="cmln-studio-editor-shell">'
                + '  <div class="cmln-studio-empty-title">No active Studio template</div>'
                + '  <div class="cmln-studio-empty-text">Open a Studio template session to start editing.</div>'
                + '</div>';
            component.detachCanvasIframe();
            return;
        }

        if (mode === "source") {
            this.renderSource(component, root, state, history);
            component.detachCanvasIframe();
            return;
        }

        this.renderCanvas(component, root, state, history);
    }

    renderSource(component, root, state, history) {
        root.innerHTML = ""
            + '<div class="cmln-studio-editor-shell cmln-studio-source-shell' + (component.isDraftDirty() ? " cmln-dirty" : "") + '">'
            + '  <div class="cmln-studio-toolbar">'
            + this.renderToolbar(component, history)
            + '  </div>'
            + '  <div class="cmln-studio-meta">'
            + '    <div class="cmln-studio-title">' + escapeHtml(state.title) + "</div>"
            + '    <div class="cmln-studio-subtitle">Source HTML</div>'
            + '    <div class="cmln-studio-resource">' + escapeHtml(state.resourceRef || "No resource") + "</div>"
            + "  </div>"
            + '  <div class="cmln-studio-source-body">'
            + '    <textarea class="cmln-studio-source-input" spellcheck="false"></textarea>'
            + '    <div class="cmln-studio-source-footer">'
            + '      <div class="cmln-studio-status' + (component.getErrorText() ? " cmln-error" : "") + '">' + escapeHtml(component.getErrorText() || "Apply HTML to update the shared template session.") + "</div>"
            + '      <button type="button" class="cmln-workspace-demo-button cmln-primary" data-action="apply-source">Apply HTML</button>'
            + "    </div>"
            + "  </div>"
            + "</div>";

        let textarea = root.querySelector(".cmln-studio-source-input");
        if (textarea instanceof HTMLTextAreaElement) {
            textarea.value = component.getCurrentDraft();
        }
    }

    renderCanvas(component, root, state, history) {
        if (root.dataset.layout !== "canvas") {
            root.dataset.layout = "canvas";
            root.innerHTML = ""
                + '<div class="cmln-studio-editor-shell cmln-studio-canvas-shell">'
                + '  <div class="cmln-studio-toolbar" data-ref="toolbar"></div>'
                + '  <div class="cmln-studio-meta">'
                + '    <div class="cmln-studio-title" data-ref="title"></div>'
                + '    <div class="cmln-studio-subtitle">Source Canvas</div>'
                + '    <div class="cmln-studio-resource" data-ref="resource"></div>'
                + "  </div>"
                + '  <div class="cmln-studio-canvas-body">'
                + '    <div class="cmln-studio-canvas-frame-shell">'
                + '      <iframe class="cmln-studio-canvas-frame" title="Studio template canvas"></iframe>'
                + "    </div>"
                + '    <div class="cmln-studio-canvas-side">'
                + '      <div class="cmln-studio-card">'
                + '        <div class="cmln-studio-card-title">Canvas</div>'
                + '        <div class="cmln-studio-card-row"><span>Mode</span><strong data-ref="canvas-mode"></strong></div>'
                + '        <div class="cmln-studio-card-row"><span>Rendered</span><strong data-ref="rendered-mode"></strong></div>'
                + '        <div class="cmln-studio-card-row"><span>Selected node</span><strong data-ref="selected-node"></strong></div>'
                + "      </div>"
                + '      <div class="cmln-studio-card">'
                + '        <div class="cmln-studio-card-title">Session Data</div>'
                + '        <div class="cmln-studio-card-row"><span>Compile options</span><strong data-ref="compile-count"></strong></div>'
                + '        <div class="cmln-studio-card-row"><span>Preview data</span><strong data-ref="preview-count"></strong></div>'
                + '        <div class="cmln-studio-card-row"><span>Annotations</span><strong data-ref="annotation-count"></strong></div>'
                + "      </div>"
                + '      <div class="cmln-studio-card">'
                + '        <div class="cmln-studio-card-title">Compile Status</div>'
                + '        <div class="cmln-studio-card-row"><span>Compiled hash</span><strong data-ref="compiled-hash"></strong></div>'
                + '        <div class="cmln-studio-card-row"><span>Warnings</span><strong data-ref="warning-count"></strong></div>'
                + '        <div class="cmln-studio-card-row"><span>Preview HTML</span><strong data-ref="preview-status"></strong></div>'
                + "      </div>"
                + '      <div class="cmln-studio-json-preview">'
                + '        <div class="cmln-studio-card-title">Annotations JSON</div>'
                + '        <pre class="cmln-studio-json" data-ref="annotations-json"></pre>'
                + "      </div>"
                + "    </div>"
                + "  </div>"
                + "</div>";
        }

        let toolbar = root.querySelector('[data-ref="toolbar"]');
        let title = root.querySelector('[data-ref="title"]');
        let resource = root.querySelector('[data-ref="resource"]');
        let canvasMode = root.querySelector('[data-ref="canvas-mode"]');
        let renderedMode = root.querySelector('[data-ref="rendered-mode"]');
        let selectedNode = root.querySelector('[data-ref="selected-node"]');
        let compileCount = root.querySelector('[data-ref="compile-count"]');
        let previewCount = root.querySelector('[data-ref="preview-count"]');
        let annotationCount = root.querySelector('[data-ref="annotation-count"]');
        let compiledHash = root.querySelector('[data-ref="compiled-hash"]');
        let warningCount = root.querySelector('[data-ref="warning-count"]');
        let previewStatus = root.querySelector('[data-ref="preview-status"]');
        let annotationsJson = root.querySelector('[data-ref="annotations-json"]');
        let iframe = root.querySelector(".cmln-studio-canvas-frame");
        let canvasState = component.getCanvasHostState();

        if (toolbar instanceof HTMLElement) {
            toolbar.innerHTML = this.renderToolbar(component, history)
                + '<button type="button" class="cmln-workspace-demo-button" data-action="set-canvas-mode" data-canvas-mode="annotate">Annotate</button>'
                + '<button type="button" class="cmln-workspace-demo-button" data-action="set-canvas-mode" data-canvas-mode="preview">Preview</button>'
                + '<button type="button" class="cmln-workspace-demo-button cmln-primary" data-action="compile-preview">Compile Preview</button>';
        }

        if (title instanceof HTMLElement) {
            title.textContent = state.title;
        }
        if (resource instanceof HTMLElement) {
            resource.textContent = state.resourceRef || "No resource";
        }
        if (canvasMode instanceof HTMLElement) {
            canvasMode.textContent = state.meta.canvasMode || "annotate";
        }
        if (renderedMode instanceof HTMLElement) {
            renderedMode.textContent = canvasState.renderedMode || "source";
        }
        if (selectedNode instanceof HTMLElement) {
            selectedNode.textContent = state.meta.selectedNodeId || "none";
        }
        if (compileCount instanceof HTMLElement) {
            compileCount.textContent = String(Object.keys(state.meta.compileOptions || {}).length);
        }
        if (previewCount instanceof HTMLElement) {
            previewCount.textContent = String(Object.keys(state.meta.previewData || {}).length);
        }
        if (annotationCount instanceof HTMLElement) {
            annotationCount.textContent = String(Array.isArray(state.meta.annotationsJson != null ? state.meta.annotationsJson.nodes : null)
                ? state.meta.annotationsJson.nodes.length
                : 0);
        }
        if (compiledHash instanceof HTMLElement) {
            compiledHash.textContent = state.meta.lastCompile != null && typeof state.meta.lastCompile.compiled_hash === "string"
                ? state.meta.lastCompile.compiled_hash
                : "none";
        }
        if (warningCount instanceof HTMLElement) {
            warningCount.textContent = String(Array.isArray(state.meta.lastCompile != null ? state.meta.lastCompile.warnings : null)
                ? state.meta.lastCompile.warnings.length
                : 0);
        }
        if (previewStatus instanceof HTMLElement) {
            previewStatus.textContent = state.meta.lastPreview != null && typeof state.meta.lastPreview.html_rendered === "string"
                ? "ready"
                : "none";
        }
        if (annotationsJson instanceof HTMLElement) {
            annotationsJson.innerHTML = formatJson(state.meta.annotationsJson || {version: 1, nodes: []});
        }

        if (iframe instanceof HTMLIFrameElement) {
            component.attachCanvasIframe(iframe);
        }
    }

    renderToolbar(component, history) {
        let isCanvas = component.getMode() !== "source";
        return ""
            + '<button type="button" class="cmln-workspace-demo-button' + (isCanvas ? " cmln-active" : "") + '" data-action="switch-view" data-view-id="' + escapeHtml(component.getCanvasViewId()) + '">Canvas</button>'
            + '<button type="button" class="cmln-workspace-demo-button' + (!isCanvas ? " cmln-active" : "") + '" data-action="switch-view" data-view-id="' + escapeHtml(component.getSourceViewId()) + '">Source</button>'
            + '<button type="button" class="cmln-workspace-demo-button" data-action="undo"' + (!history.canUndo ? " disabled" : "") + ">Undo</button>"
            + '<button type="button" class="cmln-workspace-demo-button" data-action="redo"' + (!history.canRedo ? " disabled" : "") + ">Redo</button>"
            + '<div class="cmln-workspace-demo-toolbar-status">History: ' + history.size + "</div>";
    }

    createClickHandler(component) {
        return function (event) {
            let target = event.target instanceof Element
                ? event.target.closest("[data-action]")
                : null;
            if (target == null) {
                return;
            }

            let action = target.getAttribute("data-action");
            if (action === "switch-view") {
                component.switchView(target.getAttribute("data-view-id"));
                return;
            }

            if (action === "undo") {
                component.undo();
                return;
            }

            if (action === "redo") {
                component.redo();
                return;
            }

            if (action === "apply-source") {
                component.applySourceDraft();
                return;
            }

            if (action === "compile-preview") {
                component.compilePreview();
                return;
            }

            if (action === "set-canvas-mode") {
                component.setCanvasMode(target.getAttribute("data-canvas-mode"));
            }
        };
    }

    createInputHandler(component) {
        return function (event) {
            let target = event.target instanceof HTMLTextAreaElement
                ? event.target
                : null;
            if (target == null || !target.classList.contains("cmln-studio-source-input")) {
                return;
            }

            component.updateSourceDraft(target.value);
        };
    }
}
