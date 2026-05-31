import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import HtmlSelectionInspectorUI from "./ui/HtmlSelectionInspectorUI";
import HtmlSelectionInspectorModel, {
    createHtmlSelectionAttributeControlsPatch,
    createHtmlSelectionInspectorStateConfig,
    normalizeHtmlSelectionAttributeControls,
    normalizeHtmlSelectionDescriptor,
    normalizeHtmlSelectionSurfaceTarget
} from "./HtmlSelectionInspectorModel";
import {
    createHtmlSurfaceCommandJobMessage,
    HTML_SURFACE_PATCH_NODE_ATTRIBUTES
} from "./HtmlSurfaceIntentNames";
import {normalizeHtmlSurfaceAttributePatch} from "./HtmlSurfaceModel";

function resolveStateConfig(input = null) {
    if (input != null && typeof input === "object" && input.state != null && typeof input.state === "object") {
        return input.state;
    }
    return input != null && typeof input === "object" ? input : null;
}

export default class HtmlSelectionInspector extends Container {

    constructor(data = {}) {
        super();
        this.name = "HtmlSelectionInspector";
        this.model = null;
        this.setUI(HtmlSelectionInspectorUI.createUi(this));
        this.modelHandler = new ModelHandler(this);
        this.addPropertyChangeListener(this.modelHandler);
        this.setModel(new HtmlSelectionInspectorModel());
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

    setSelectionDescriptor(selectionDescriptor = null) {
        let model = this.getModel();
        return model != null && typeof model.setSelectionDescriptor === "function"
            ? model.setSelectionDescriptor(selectionDescriptor)
            : false;
    }

    clearSelectionDescriptor() {
        let model = this.getModel();
        return model != null && typeof model.clearSelectionDescriptor === "function"
            ? model.clearSelectionDescriptor()
            : false;
    }

    getSelectionDescriptor() {
        let model = this.getModel();
        return model != null && typeof model.getSelectionDescriptor === "function"
            ? model.getSelectionDescriptor()
            : null;
    }

    getSelectedNodeDescriptor() {
        let model = this.getModel();
        return model != null && typeof model.getSelectedNodeDescriptor === "function"
            ? model.getSelectedNodeDescriptor()
            : null;
    }

    getSelectedNodeId() {
        let descriptor = this.getSelectionDescriptor();
        return descriptor != null ? descriptor.nodeId : null;
    }

    setSurfaceTarget(surfaceTarget = null) {
        let model = this.getModel();
        return model != null && typeof model.setSurfaceTarget === "function"
            ? model.setSurfaceTarget(surfaceTarget)
            : false;
    }

    getSurfaceTarget() {
        let model = this.getModel();
        return model != null && typeof model.getSurfaceTarget === "function"
            ? model.getSurfaceTarget()
            : null;
    }

    canPatchSelection() {
        return this.getSelectedNodeId() != null && this.getSurfaceTarget() != null;
    }

    setAttributeControls(attributeControls = []) {
        let model = this.getModel();
        return model != null && typeof model.setAttributeControls === "function"
            ? model.setAttributeControls(attributeControls)
            : false;
    }

    getAttributeControls() {
        let model = this.getModel();
        return model != null && typeof model.getAttributeControls === "function"
            ? model.getAttributeControls()
            : [];
    }

    canPatchAttributeControls() {
        return this.canPatchSelection() && this.getAttributeControls().length > 0;
    }

    requestPatchSelectedNodeAttributes(patch = null) {
        let nodeId = this.getSelectedNodeId();
        return nodeId != null
            ? this.requestPatchNodeAttributes(nodeId, patch)
            : false;
    }

    requestPatchSelectedAttributeControls(values = null) {
        let patch = createHtmlSelectionAttributeControlsPatch(this.getAttributeControls(), values);
        return patch != null
            ? this.requestPatchSelectedNodeAttributes(patch)
            : false;
    }

    requestPatchNodeAttributes(nodeId, patch = null) {
        let normalizedPatch = normalizeHtmlSurfaceAttributePatch(patch);
        let target = this.getSurfaceTarget();
        let sender = this.getSender();
        if (typeof nodeId !== "string" || nodeId.length < 1 || normalizedPatch == null
            || target == null || sender == null || typeof sender.sendMessage !== "function") {
            return false;
        }

        return this.requestRuntimeIntentToTarget(HTML_SURFACE_PATCH_NODE_ATTRIBUTES, target, {
            nodeId: nodeId,
            patch: normalizedPatch
        }, createHtmlSurfaceCommandJobMessage);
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
            selectionDescriptor: Object.prototype.hasOwnProperty.call(state, "selectionDescriptor")
                ? normalizeHtmlSelectionDescriptor(state.selectionDescriptor)
                : this.getSelectionDescriptor(),
            surfaceTarget: Object.prototype.hasOwnProperty.call(state, "surfaceTarget")
                ? normalizeHtmlSelectionSurfaceTarget(state.surfaceTarget)
                : this.getSurfaceTarget(),
            attributeControls: Object.prototype.hasOwnProperty.call(state, "attributeControls")
                ? normalizeHtmlSelectionAttributeControls(state.attributeControls)
                : this.getAttributeControls()
        });
    }

    getStateEnvironment() {
        return createHtmlSelectionInspectorStateConfig(this.getModel());
    }

    transform(initiator) {
        if (this.components.length > 0) {
            this.hierarchyManager.buildHierarchy(this.components, this);
        }
        if (this.ui != null && typeof this.ui.transform === "function") {
            this.ui.transform(this);
        }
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
