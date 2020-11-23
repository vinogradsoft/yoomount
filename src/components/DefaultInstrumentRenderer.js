import Tool from "./Tool";

export default class DefaultInstrumentRenderer {

    constructor() {
        this.visualizeComponent = new Tool();
    }

    getVisualizeHtml(component, index, item, isSelected) {
       
        let pluginStorage = component.bus.getPluginStorage();
        let plugin = pluginStorage.getPluginByName(item.name);
        let icon = plugin.getIcon();
        this.visualizeComponent.setID(item.id);
        this.visualizeComponent.setSelected(isSelected);
        this.visualizeComponent.setIcon(icon);
        let html = this.visualizeComponent.getHtml();
        return html.clone();
    }
}