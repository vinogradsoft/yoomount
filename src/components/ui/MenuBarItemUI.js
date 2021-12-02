import ToolUI from "./ToolUI";
import container from '../html/menu-bar-item/menu-bar-item-container.html';
import $ from "jquery";

var ui = null;
export default class MenuBarItemUI extends ToolUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new MenuBarItemUI();
            return ui;
        }
        return ui;
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
    }

    renderLabel(component, text) {
        let html = component.getHtml();
        $(html).find('.cmln-text').html(text);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'LABEL_CHANGED') {
            let component = propertyEvent.getSource();
            let text = propertyEvent.getNewValue();
            this.renderLabel(component, text);
        }
    }
}


