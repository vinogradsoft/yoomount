import ComponentUI from "./ComponentUI";
import $ from "../../utils/DOMUtils.js";

function resolveElement(component) {
    let documentElement = document.getElementById(component.getID());
    if (documentElement != null) {
        return documentElement;
    }

    let html = component.getHtml();
    if (html != null && typeof html.get === 'function') {
        return html.get();
    }

    return null;
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatMultiline(value) {
    return escapeHtml(value).replace(/\n/g, '<br>');
}

function renderMetaRows(meta) {
    if (meta == null || typeof meta !== 'object') {
        return '';
    }

    let rows = [];

    if (typeof meta.origin === 'string' && meta.origin.length > 0) {
        rows.push({label: 'Origin', value: meta.origin});
    }

    if (typeof meta.pluginName === 'string' && meta.pluginName.length > 0) {
        rows.push({label: 'Plugin', value: meta.pluginName});
    }

    if (typeof meta.contentType === 'string' && meta.contentType.length > 0) {
        rows.push({label: 'Content type', value: meta.contentType});
    }

    if (typeof meta.source === 'string' && meta.source.length > 0) {
        rows.push({label: 'Source', value: meta.source});
    }

    if (typeof meta.menuPath === 'string' && meta.menuPath.length > 0) {
        rows.push({label: 'Menu path', value: meta.menuPath});
    }

    if (typeof meta.templateTitle === 'string' && meta.templateTitle.length > 0) {
        rows.push({label: 'Template', value: meta.templateTitle});
    }

    if (typeof meta.canvasMode === 'string' && meta.canvasMode.length > 0) {
        rows.push({label: 'Canvas mode', value: meta.canvasMode});
    }

    if (rows.length === 0) {
        return '';
    }

    return ''
        + '<div class="cmln-workspace-demo-meta-rows">'
        + rows.map(function (row) {
            return ''
                + '<div class="cmln-workspace-demo-meta-row">'
                + '  <div class="cmln-workspace-demo-meta-key">' + escapeHtml(row.label) + '</div>'
                + '  <div class="cmln-workspace-demo-meta-value">' + escapeHtml(row.value) + '</div>'
                + '</div>';
        }).join('')
        + '</div>';
}

export default class WorkspaceDocumentEditorUI extends ComponentUI {

    constructor() {
        super();
        this.handlers = new WeakMap();
    }

    static createUi() {
        return new WorkspaceDocumentEditorUI();
    }

    installUI(component) {
        component.addComponentChangeListener(this);
        component.addDocumentChangedListener(this.handler);
        let id = this.createId();
        component.setID('cmln-' + id);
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
        component.html = $('<div class="cmln-workspace-demo-editor"></div>').attr('id', component.getID());
        this.render(component);
    }

    htmlInserted(component) {
        let root = resolveElement(component);
        if (root == null) {
            return;
        }

        let clickHandler = this.createClickHandler(component);
        let inputHandler = this.createInputHandler(component);

        root.addEventListener('click', clickHandler);
        root.addEventListener('input', inputHandler);
        this.handlers.set(root, {
            clickHandler: clickHandler,
            inputHandler: inputHandler
        });
    }

    htmlRemoved(component) {
        let root = resolveElement(component);
        if (root == null) {
            return;
        }

        let handlers = this.handlers.get(root);
        if (handlers == null) {
            return;
        }

        root.removeEventListener('click', handlers.clickHandler);
        root.removeEventListener('input', handlers.inputHandler);
        this.handlers.delete(root);
    }

    componentVisible(event) {
        super.componentVisible(event);
        let component = event.getSource();
        this.render(component);
    }

    render(component) {
        let root = resolveElement(component);
        if (root == null) {
            return;
        }

        let state = component.getViewState();
        let history = component.getHistoryInfo();
        let mode = component.getMode();
        let isVisual = mode === 'visual';
        let context = component.getCurrentContext();
        let draft = component.getCurrentDraft();
        let errorText = component.getErrorText();
        let hasContext = context != null && state != null;
        let title = state != null ? state.title : 'No active document';
        let resourceRef = state != null && state.resourceRef != null
            ? String(state.resourceRef)
            : 'No resource selected';
        let notes = state != null ? state.notes : 'Open a workspace context to start editing.';
        let content = state != null ? state.content : '';
        let meta = state != null ? state.meta : null;
        let contextLabel = context != null && typeof context.label === 'string'
            ? context.label
            : 'No active tab';
        let dirtyClass = component.isDraftDirty() ? ' cmln-workspace-demo-editor-dirty' : '';

        root.innerHTML = ''
            + '<div class="cmln-workspace-demo-editor-shell' + dirtyClass + '">'
            + '  <div class="cmln-workspace-demo-toolbar">'
            + '    <button type="button" class="cmln-workspace-demo-button' + (isVisual ? ' cmln-active' : '') + '" data-action="switch-view" data-view-id="visual"' + (!hasContext ? ' disabled' : '') + '>Visual</button>'
            + '    <button type="button" class="cmln-workspace-demo-button' + (!isVisual ? ' cmln-active' : '') + '" data-action="switch-view" data-view-id="source"' + (!hasContext ? ' disabled' : '') + '>Source</button>'
            + '    <button type="button" class="cmln-workspace-demo-button" data-action="undo"' + (!history.canUndo ? ' disabled' : '') + '>Undo</button>'
            + '    <button type="button" class="cmln-workspace-demo-button" data-action="redo"' + (!history.canRedo ? ' disabled' : '') + '>Redo</button>'
            + '    <div class="cmln-workspace-demo-toolbar-status">Snapshots: ' + history.size + '</div>'
            + '  </div>'
            + '  <div class="cmln-workspace-demo-meta">'
            + '    <div class="cmln-workspace-demo-title">' + escapeHtml(title) + '</div>'
            + '    <div class="cmln-workspace-demo-subtitle">Tab: ' + escapeHtml(contextLabel) + '</div>'
            + '    <div class="cmln-workspace-demo-resource">' + escapeHtml(resourceRef) + '</div>'
            + '  </div>'
            + this.renderBody({
                mode: mode,
                hasContext: hasContext,
                draft: draft,
                content: content,
                notes: notes,
                meta: meta,
                errorText: errorText
            })
            + '</div>';
    }

    renderBody({mode, hasContext, draft, content, notes, meta, errorText}) {
        if (!hasContext) {
            return ''
                + '<div class="cmln-workspace-demo-empty">'
                + '  <div class="cmln-workspace-demo-empty-title">No active document</div>'
                + '  <div class="cmln-workspace-demo-empty-text">Open a tab from the menu or drop a palette item into the workspace.</div>'
                + '</div>';
        }

        if (mode === 'source') {
            return ''
                + '<div class="cmln-workspace-demo-body cmln-workspace-demo-source-mode">'
                + '  <textarea class="cmln-workspace-demo-source-input" spellcheck="false">' + escapeHtml(draft) + '</textarea>'
                + '  <div class="cmln-workspace-demo-footer">'
                + '    <div class="cmln-workspace-demo-status' + (errorText ? ' cmln-error' : '') + '">' + escapeHtml(errorText || 'Apply valid JSON to create a new snapshot.') + '</div>'
                + '    <button type="button" class="cmln-workspace-demo-button cmln-primary" data-action="apply">Apply JSON</button>'
                + '  </div>'
                + '</div>';
        }

        return ''
            + '<div class="cmln-workspace-demo-body cmln-workspace-demo-visual-mode">'
            + '  <div class="cmln-workspace-demo-editor-column">'
            + '    <div class="cmln-workspace-demo-label">Content</div>'
            + '    <textarea class="cmln-workspace-demo-visual-input" spellcheck="false">' + escapeHtml(draft) + '</textarea>'
            + '    <div class="cmln-workspace-demo-footer">'
            + '      <div class="cmln-workspace-demo-status">' + escapeHtml('Save the visual draft as a snapshot, then switch to Source.') + '</div>'
            + '      <button type="button" class="cmln-workspace-demo-button cmln-primary" data-action="apply">Save snapshot</button>'
            + '    </div>'
            + '  </div>'
            + '  <div class="cmln-workspace-demo-preview">'
            + '    <div class="cmln-workspace-demo-preview-title">Preview</div>'
            + '    <div class="cmln-workspace-demo-preview-card">'
            + '      <div class="cmln-workspace-demo-preview-content">' + formatMultiline(content) + '</div>'
            + '      <div class="cmln-workspace-demo-preview-notes">' + escapeHtml(notes) + '</div>'
            +        renderMetaRows(meta)
            + '    </div>'
            + '  </div>'
            + '</div>';
    }

    createClickHandler(component) {
        return function (event) {
            let target = event.target instanceof Element
                ? event.target.closest('[data-action]')
                : null;

            if (target == null) {
                return;
            }

            let action = target.getAttribute('data-action');
            if (action === 'switch-view') {
                component.switchView(target.getAttribute('data-view-id'));
                return;
            }

            if (action === 'undo') {
                component.undo();
                return;
            }

            if (action === 'redo') {
                component.redo();
                return;
            }

            if (action === 'apply') {
                component.applyDraft();
            }
        };
    }

    createInputHandler(component) {
        return function (event) {
            let target = event.target instanceof HTMLTextAreaElement
                ? event.target
                : null;

            if (target == null) {
                return;
            }

            component.updateDraft(target.value);
        };
    }

}
