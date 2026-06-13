import ComponentUI from "./ComponentUI";

export default class AbstractPanelUI extends ComponentUI {

    installModels(component) {
        let selectedModel = component.getSelectedModel();
        if (selectedModel == null) {
            throw new Error(component.constructor.name + " requires selectedModel before UI install");
        }
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

}
