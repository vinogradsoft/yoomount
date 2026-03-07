import ComponentUI from "./ComponentUI";
import container from '../html/slot-container.html';
import SlotModel from "../SlotModel";
import DnDDomBridge from "../../dnd/DnDDomBridge";
import {assertRequiredRoles} from "./RoleContract";
import {setStateFlag} from "./StateContract";
import $ from "../../utils/DOMUtils.js";

var ui = null;

function resolveElement(component) {
    let documentElement = document.getElementById(component.getID());
    if (documentElement != null) {
        return documentElement;
    }

    let html = component.getHtml();
    if (html != null && typeof html.get === 'function') {
        return html.get();
    }

    return null;
}

export default class SlotUI extends ComponentUI {

    constructor() {
        super();
        this.dndBridge = new DnDDomBridge();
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
        return '[data-ym-role="slot-content"]';
    }

    getDefaultHeadSpaceSelector(component) {
        return '[data-ym-role="slot-head"]';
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
        assertRequiredRoles("Slot", component.html, [
            "slot-root",
            "slot-content",
            "slot-head",
            "slot-title",
            "slot-icon"
        ]);
    }

    htmlInserted(component) {
        let element = resolveElement(component);
        if (element != null) {
            this.dndBridge.attachSource(element, component);
        }
    }

    htmlRemoved(component) {
        let element = resolveElement(component);
        if (element != null) {
            this.dndBridge.detachSource(element);
        }
    }

    transform(component) {
        let model = component.getModel();
        if (!model) {
            return;
        }
        if (model.isSelected()) {
            setStateFlag(component.getHtml(), "selected", true);
        } else {
            setStateFlag(component.getHtml(), "selected", false);
        }
    }

    renderLabel(component, html) {
        let el = $(html).find('[data-ym-role="slot-title"]');
        if (el) el.html(component.getLabel());
    }

    renderIcon(component, html, icon) {
        let el = $(html).find('[data-ym-role="slot-icon"]');
        if (el) el.html(icon);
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
            if (typeof icon === 'string' && icon.trim().startsWith('<')) {
                let wrapper = $('<div>' + icon + '</div>');
                if (wrapper) {
                    let svgEl = wrapper.find('svg');
                    if (svgEl) {
                        svgEl.css('width', '22px');
                        svgEl.css('height', '22px');
                        svgEl.css('filter', ' brightness(0) invert(1)');
                    }
                    icon = wrapper.html();
                }
            }
            this.renderIcon(slot, slot.getHtml(), icon);
        }
    }

}
