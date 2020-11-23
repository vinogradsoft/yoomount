import ToolUI from "./ToolUI";
import container from '../html/menu-bar-item/menu-bar-item-container.html';
import Model from "../ToolModel";
import ActionEvent from "../event/ActionEvent";
import $ from "jquery";

var ui = null;
export default class MenuBarItemUI extends ToolUI {

    constructor() {
        super();
    }

    static createUi(comp) {
        if (ui == null) {
            ui = new MenuBarItemUI();
            return ui;
        }
        return ui;
    }

    installListeners(comp) {
        comp.addPropertyChengeListener(this);
    }

    uninstallListeners(comp) {
        comp.removePropertyChengeListener(this);
    }

    createHtml(comp) {
        comp.html = $(container).attr('id', comp.getID());
    }

    renderLabel(comp, text) {
        let html = comp.getHtml();
        $(html).find('.cmln-text').html(text);
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name === 'LABEL_CHANGED') {
            let comp = proppertyEvent.getSource();
            let text = proppertyEvent.getNewValue();
            this.renderLabel(comp, text);
        }
    }
}


