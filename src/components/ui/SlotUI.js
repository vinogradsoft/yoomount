import ComponentUI from "./ComponentUI";
import container from '../html/slot/slot-container.html';
import SlotModel from "../SlotModel";
import $ from "jquery";

var ui = null;
export default class SlotUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(comp) {
        if (ui == null) {
            ui = new SlotUI();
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

    getDefaultChildsIndicate(comp) {
        return '.cmln-slot-control';
    }

    getDefaultChildsIndicateHead(comp) {
        return '.cmln-slot-title';
    }

    installModels(comp) {
        let model = comp.getModel();
        if (model == null) {
            model = this.createModel(comp);
            comp.setModel(model);
        }
    }

    createModel(comp) {
        return new SlotModel();
    }

    createHtml(comp) {
        comp.html = $(container).attr('id', comp.getID());
    }

    transform(comp) {
        let model = comp.getModel();
        if (!model) {
            return;
        }
        if (model.isSelected()) {
            $('#' + comp.getID()).addClass('cmln-selected');
        } else {
            $('#' + comp.getID()).removeClass('cmln-selected');
        }
    }

    renderLabel(comp, html) {
        $(html).find('.cmln-slot-title-text').html(comp.getLabel());
    }

    renderIcon(comp, html, icon) {
        $(html).find('.cmln-icon').html(icon);
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name === 'LABEL_CHANGED') {
            let slot = proppertyEvent.getSource();
            this.renderLabel(slot, slot.getHtml());
        } else if (name === 'COMPONENT_PLUGIN_CHANGED') {
            let slot = proppertyEvent.getSource();

            let plugin = proppertyEvent.getNewValue();
            if (plugin == null) {
                let oldPlugin = proppertyEvent.getOldValue();
                slot.removeComponent(oldPlugin);
                return;
            }
            slot.setLabel(plugin.getTitle());
            slot.setIcon(plugin.getIcon());
        } else if (name === 'ICON_CHANGED') {
            let icon = proppertyEvent.getNewValue();
            let slot = proppertyEvent.getSource();
            icon = $(icon).css('width', '22px');
            icon = $(icon).css('height', '22px');
            icon = $(icon).css('filter', ' brightness(0) invert(1)');
            this.renderIcon(slot, slot.getHtml(), icon);
        }
    }

}

