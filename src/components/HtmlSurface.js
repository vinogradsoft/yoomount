import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import HtmlSurfaceUI from "./ui/HtmlSurfaceUI";
import HtmlSurfaceModel, {
    normalizeHtmlSurfaceAttributePatch,
    createHtmlSurfaceNodeDescriptor,
    createHtmlSurfaceStateConfig,
    normalizeHtmlSurfaceAllowScripts,
    normalizeHtmlSurfaceNodeId,
    normalizeHtmlSurfaceText
} from "./HtmlSurfaceModel";
import {
    createHtmlSurfaceCommandJobMessage,
    createHtmlSurfaceFactJobMessage,
    HTML_SURFACE_CLEAR_SELECTION,
    HTML_SURFACE_PATCH_NODE_ATTRIBUTES,
    HTML_SURFACE_SELECT_NODE,
    HTML_SURFACE_SELECTION_CHANGED
} from "./HtmlSurfaceIntentNames";

function resolveStateConfig(input = null) {
    if (input != null && typeof input === "object" && input.state != null && typeof input.state === "object") {
        return input.state;
    }
    return input != null && typeof input === "object" ? input : null;
}

export default class HtmlSurface extends Container {

    constructor(data = {}) {
        super();
        this.name = "HtmlSurface";
        this.model = null;
        this.setUI(HtmlSurfaceUI.createUi(this));
        this.modelHandler = new ModelHandler(this);
        this.addPropertyChangeListener(this.modelHandler);
        this.setModel(new HtmlSurfaceModel());
        this.applyStateConfig(resolveStateConfig(data));
    }

    getModel() {
        return this.model;
    }

    setModel(model) {
        if (model == null || typeof model.addStateChangedListener !== "function") {
            return false;
        }

        let oldValue = this.model;
        if (oldValue === model) {
            return false;
        }

        this.model = model;
        let event = new PropertyEvent(this, "MODEL_CHANGED", oldValue, model);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    setDocumentHtml(documentHtml = "") {
        let model = this.getModel();
        return model != null && typeof model.setDocumentHtml === "function"
            ? model.setDocumentHtml(documentHtml)
            : false;
    }

    getDocumentHtml() {
        let model = this.getModel();
        return model != null && typeof model.getDocumentHtml === "function"
            ? model.getDocumentHtml()
            : "";
    }

    setViewportId(viewportId = null) {
        let model = this.getModel();
        return model != null && typeof model.setViewportId === "function"
            ? model.setViewportId(viewportId)
            : false;
    }

    getViewportId() {
        let model = this.getModel();
        return model != null && typeof model.getViewportId === "function"
            ? model.getViewportId()
            : null;
    }

    setResourceUri(resourceUri = null) {
        let model = this.getModel();
        return model != null && typeof model.setResourceUri === "function"
            ? model.setResourceUri(resourceUri)
            : false;
    }

    getResourceUri() {
        let model = this.getModel();
        return model != null && typeof model.getResourceUri === "function"
            ? model.getResourceUri()
            : null;
    }

    setAllowScripts(allowScripts = false) {
        let model = this.getModel();
        return model != null && typeof model.setAllowScripts === "function"
            ? model.setAllowScripts(allowScripts)
            : false;
    }

    allowsScripts() {
        let model = this.getModel();
        return model != null && typeof model.allowsScripts === "function"
            ? model.allowsScripts()
            : false;
    }

    canSelectNodeById(nodeId) {
        return normalizeHtmlSurfaceNodeId(nodeId) != null;
    }

    selectNodeById(nodeId) {
        let normalizedNodeId = normalizeHtmlSurfaceNodeId(nodeId);
        if (normalizedNodeId == null) {
            return false;
        }

        let previousNodeId = this.getSelectedNodeId();
        let model = this.getModel();
        let selected = model != null && typeof model.selectNodeById === "function"
            ? model.selectNodeById(normalizedNodeId)
            : false;
        if (selected === true) {
            this.publishSelectionChanged(previousNodeId);
        }
        return selected;
    }

    clearSelection() {
        let previousNodeId = this.getSelectedNodeId();
        let model = this.getModel();
        let cleared = model != null && typeof model.clearSelection === "function"
            ? model.clearSelection()
            : false;
        if (cleared === true) {
            this.publishSelectionChanged(previousNodeId);
        }
        return cleared;
    }

    getSelectedNodeId() {
        let model = this.getModel();
        return model != null && typeof model.getSelectedNodeId === "function"
            ? model.getSelectedNodeId()
            : null;
    }

    getNodeDescriptorById(nodeId) {
        let normalizedNodeId = normalizeHtmlSurfaceNodeId(nodeId);
        if (normalizedNodeId == null) {
            return null;
        }
        return createHtmlSurfaceNodeDescriptor(this.getDocumentHtml(), normalizedNodeId);
    }

    getSelectedNodeDescriptor() {
        return this.getNodeDescriptorById(this.getSelectedNodeId());
    }

    patchNodeAttributes(nodeId, patch = null) {
        let normalizedNodeId = normalizeHtmlSurfaceNodeId(nodeId);
        let normalizedPatch = normalizeHtmlSurfaceAttributePatch(patch);
        if (normalizedNodeId == null || normalizedPatch == null) {
            return false;
        }

        let model = this.getModel();
        let patched = model != null && typeof model.patchNodeAttributes === "function"
            ? model.patchNodeAttributes(normalizedNodeId, normalizedPatch)
            : false;
        if (patched === true) {
            this.transform(this);
            if (this.getSelectedNodeId() === normalizedNodeId) {
                this.publishSelectionChanged(normalizedNodeId);
            }
        }
        return patched;
    }

    getSelectionDescriptor(previousNodeId = null) {
        let nodeId = this.getSelectedNodeId();
        let normalizedPreviousNodeId = normalizeHtmlSurfaceNodeId(previousNodeId);
        return {
            nodeId: nodeId,
            previousNodeId: normalizedPreviousNodeId,
            nodeDescriptor: this.getNodeDescriptorById(nodeId),
            previousNodeDescriptor: this.getNodeDescriptorById(normalizedPreviousNodeId),
            viewportId: this.getViewportId(),
            resourceUri: this.getResourceUri()
        };
    }

    requestSelectNode(nodeId) {
        if (!this.canSelectNodeById(nodeId)) {
            return false;
        }

        let normalizedNodeId = normalizeHtmlSurfaceNodeId(nodeId);
        return this.requestRuntimeIntent(HTML_SURFACE_SELECT_NODE, {
            nodeId: normalizedNodeId,
            nodeDescriptor: this.getNodeDescriptorById(normalizedNodeId),
            viewportId: this.getViewportId(),
            resourceUri: this.getResourceUri()
        }, createHtmlSurfaceCommandJobMessage, () => this.getSelectedNodeId() === normalizedNodeId || this.selectNodeById(normalizedNodeId));
    }

    requestClearSelection() {
        return this.requestRuntimeIntent(HTML_SURFACE_CLEAR_SELECTION, {
            viewportId: this.getViewportId(),
            resourceUri: this.getResourceUri()
        }, createHtmlSurfaceCommandJobMessage, () => this.getSelectedNodeId() == null || this.clearSelection());
    }

    requestPatchNodeAttributes(nodeId, patch = null) {
        let normalizedNodeId = normalizeHtmlSurfaceNodeId(nodeId);
        let normalizedPatch = normalizeHtmlSurfaceAttributePatch(patch);
        if (normalizedNodeId == null || normalizedPatch == null) {
            return false;
        }

        return this.requestRuntimeIntent(HTML_SURFACE_PATCH_NODE_ATTRIBUTES, {
            nodeId: normalizedNodeId,
            patch: normalizedPatch,
            nodeDescriptor: this.getNodeDescriptorById(normalizedNodeId),
            viewportId: this.getViewportId(),
            resourceUri: this.getResourceUri()
        }, createHtmlSurfaceCommandJobMessage, () => this.patchNodeAttributes(normalizedNodeId, normalizedPatch));
    }

    publishSelectionChanged(previousNodeId = null) {
        return this.publishRuntimeFact(
            HTML_SURFACE_SELECTION_CHANGED,
            this.getSelectionDescriptor(previousNodeId),
            createHtmlSurfaceFactJobMessage
        );
    }

    applyStateConfig(state = null) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        let model = this.getModel();
        if (model == null || typeof model.applyState !== "function") {
            return false;
        }
        return model.applyState({
            documentHtml: normalizeHtmlSurfaceText(state.documentHtml) != null
                ? state.documentHtml
                : this.getDocumentHtml(),
            viewportId: Object.prototype.hasOwnProperty.call(state, "viewportId")
                ? state.viewportId
                : this.getViewportId(),
            resourceUri: Object.prototype.hasOwnProperty.call(state, "resourceUri")
                ? state.resourceUri
                : this.getResourceUri(),
            allowScripts: Object.prototype.hasOwnProperty.call(state, "allowScripts")
                ? normalizeHtmlSurfaceAllowScripts(state.allowScripts)
                : this.allowsScripts(),
            selectedNodeId: Object.prototype.hasOwnProperty.call(state, "selectedNodeId")
                ? state.selectedNodeId
                : this.getSelectedNodeId()
        });
    }

    getStateEnvironment() {
        return createHtmlSurfaceStateConfig(this.getModel());
    }

    transform(initiator) {
        if (this.components.length > 0) {
            this.hierarchyManager.buildHierarchy(this.components, this);
        }
        if (this.ui != null && typeof this.ui.transform === "function") {
            this.ui.transform(this);
        }
    }

    notifyLayoutChanged() {
        if (this.ui != null && typeof this.ui.syncSelectionOverlay === "function") {
            return this.ui.syncSelectionOverlay(this);
        }
        return false;
    }

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveStateConfig(object));
    }

    toConfig() {
        let env = super.toConfig();
        let state = this.getStateEnvironment();
        if (state != null) {
            env.state = state;
        }
        return env;
    }
}

class ModelHandler {

    constructor(component) {
        this.component = component;
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === "MODEL_CHANGED") {
            let oldModel = propertyEvent.getOldValue();
            if (oldModel != null && typeof oldModel.removeStateChangedListener === "function") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            if (newModel != null && typeof newModel.addStateChangedListener === "function") {
                newModel.addStateChangedListener(this);
            }
        }

        this.component.transform(this.component);
    }

    stateChanged(e) {
        this.component.transform(this.component);
    }
}
