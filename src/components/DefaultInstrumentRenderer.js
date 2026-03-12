import Tool from "./Tool";

function createFallbackIcon(pluginName) {
    let label = typeof pluginName === "string" && pluginName.length > 0
        ? pluginName
        : "?";
    return "<div>" + label[0] + "</div>";
}

export default class DefaultInstrumentRenderer {

    constructor() {
        this.visualizeComponent = new Tool();
    }

    getVisualizeHtml(component, index, item, isSelected) {
        let resolver = component != null && component.bus != null && typeof component.bus.getPluginReferenceResolver === "function"
            ? component.bus.getPluginReferenceResolver()
            : null;
        let presentation = resolver != null && typeof resolver.getPresentation === "function"
            ? resolver.getPresentation(item.name)
            : null;
        let icon = presentation != null && typeof presentation.icon === "string" && presentation.icon.length > 0
            ? presentation.icon
            : createFallbackIcon(item != null ? item.name : null);
        this.visualizeComponent.setId(item.id);
        this.visualizeComponent.setSelected(isSelected);
        this.visualizeComponent.setIcon(icon);
        let html = this.visualizeComponent.getHtml();
        return html.clone();
    }
}
