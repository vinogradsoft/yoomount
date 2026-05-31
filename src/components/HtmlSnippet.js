import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import HtmlSnippetUI from "./ui/HtmlSnippetUI";
import HtmlSnippetModel, {createHtmlSnippetStateConfig} from "./HtmlSnippetModel";

function resolveStateConfig(input = null) {
    if (input != null && typeof input === "object" && input.state != null && typeof input.state === "object") {
        return input.state;
    }
    return input != null && typeof input === "object" ? input : null;
}

export default class HtmlSnippet extends Container {

    constructor(data = {}) {
        super();
        this.name = "HtmlSnippet";
        this.model = null;
        this.modelHandler = new ModelHandler(this);
        this.addPropertyChangeListener(this.modelHandler);
        this.setModel(new HtmlSnippetModel(resolveStateConfig(data)));
        this.setUI(HtmlSnippetUI.createUi(this));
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

    setLabel(label) {
        return this.getModel().setLabel(label);
    }

    getLabel() {
        let model = this.getModel();
        return model != null ? model.getLabel() : "";
    }

    setDescription(description) {
        return this.getModel().setDescription(description);
    }

    getDescription() {
        let model = this.getModel();
        return model != null ? model.getDescription() : "";
    }

    setSnippetHtml(html) {
        return this.getModel().setHtml(html);
    }

    getSnippetHtml() {
        let model = this.getModel();
        return model != null ? model.getHtml() : "";
    }

    setSnippetText(text) {
        return this.getModel().setText(text);
    }

    getSnippetText() {
        let model = this.getModel();
        return model != null ? model.getText() : "";
    }

    getConfiguredSnippetText() {
        let model = this.getModel();
        return model != null ? model.getConfiguredText() : "";
    }

    applyStateConfig(state = null) {
        let model = this.getModel();
        return model != null && typeof model.applyStateConfig === "function"
            ? model.applyStateConfig(state)
            : false;
    }

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveStateConfig(object));
    }

    getStateEnvironment() {
        return createHtmlSnippetStateConfig(this);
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
        this.transform();
    }

    stateChanged() {
        this.transform();
    }

    transform() {
        if (this.component.getUI() != null) {
            this.component.transform(this.component);
        }
    }

}
