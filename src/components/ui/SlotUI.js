import ComponentUI from "./ComponentUI";
import container from '../html/slot/slot-container.html';
import SlotModel from "../SlotModel";
import $ from "jquery";

var ui = null;
export default class SlotUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new SlotUI();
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

    getDefaultSpaceSelector(component) {
        return '.cmln-slot-control';
    }

    getDefaultHeadSpaceSelector(component) {
        return '.cmln-slot-title';
    }

    installModels(component) {
        let model = component.getModel();
        if (model == null) {
            model = this.createModel(component);
            component.setModel(model);
        }
    }

    createModel(component) {
        return new SlotModel();
    }

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
    }

    transform(component) {
        let model = component.getModel();
        if (!model) {
            return;
        }
        if (model.isSelected()) {
            $('#' + component.getID()).addClass('cmln-selected');
        } else {
            $('#' + component.getID()).removeClass('cmln-selected');
        }
    }

    renderLabel(component, html) {
        $(html).find('.cmln-slot-title-text').html(component.getLabel());
    }

    renderIcon(component, html, icon) {
        $(html).find('.cmln-icon').html(icon);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'LABEL_CHANGED') {
            let slot = propertyEvent.getSource();
            this.renderLabel(slot, slot.getHtml());
        } else if (name === 'COMPONENT_PLUGIN_CHANGED') {
            let slot = propertyEvent.getSource();

            let plugin = propertyEvent.getNewValue();
            if (plugin == null) {
                let oldPlugin = propertyEvent.getOldValue();
                slot.removeComponent(oldPlugin);
                return;
            }
            slot.setLabel(plugin.getTitle());
            slot.setIcon(plugin.getIcon());
        } else if (name === 'ICON_CHANGED') {
            let icon = propertyEvent.getNewValue();
            let slot = propertyEvent.getSource();
            icon = $(icon).css('width', '22px');
            icon = $(icon).css('height', '22px');
            icon = $(icon).css('filter', ' brightness(0) invert(1)');
            this.renderIcon(slot, slot.getHtml(), icon);
        }
    }

}

