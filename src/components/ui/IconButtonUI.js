import BasicButtonUI from "./BasicButtonUI";
import container from '../html/icon-button/icon-button-container.html';
import Model from "../BasictButtonModel";
import $ from "jquery";

var ui = null;
export default class IconButtonUI extends BasicButtonUI {

    constructor() {
        super();
    }

    installUI(comp) {
        comp.addPropertyChengeListener(this);
        super.installUI(comp);
    }

    uninstallListeners(comp) {
        comp.removePropertyChengeListener(this);
    }

    static createUi(comp) {
        if (ui == null) {
            ui = new IconButtonUI();
            return ui;
        }
        return ui;
    }

    createModel(comp) {
        return new Model();
    }

    createHtml(comp) {
        comp.html = $(container).attr('id', comp.getID());
    }

    renderIcon(comp, html) {
        $(html).html(comp.getIcon());
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'ICON_CHANGED') {
            let item = propertyEvent.getSource();
            let count = item.getComponentCount();
            if (count > 0) {
                return;
            }
            this.renderIcon(item, item.getHtml());
        }
    }
}
