import container from '../html/tab-container.html';
import Model from "../TabModel";
import ActionEvent from "../event/ActionEvent";
import ToolUI from "./ToolUI";
import DnDDomBridge from "../../dnd/DnDDomBridge";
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

export default class TabUI extends ToolUI {

    constructor() {
        super();
        this.dndBridge = new DnDDomBridge();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new TabUI();
            return ui;
        }
        return ui;
    }

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
    }

    createModel(component) {
        return new Model();
    }

    transform(component) {
        let model = component.getModel();
        let html = component.getHtml();
        if (!model) {
            return;
        }

        let enabled = model.isEnabled();

        if (enabled) {
            $(html).removeClass('cmln-disabled');
        } else {
            $(html).addClass('cmln-disabled');
            $(html).removeClass('cmln-selected');
        }

        let selected = model.isSelected();

        if (selected && enabled) {
            $(html).addClass('cmln-selected');
        } else {
            $(html).removeClass('cmln-selected');
        }

        this.renderLabel(component, html);
        this.renderIcon(component, html);
    }

    renderLabel(component, html) {
        let el = $(html).find('.cmln-tab-text');
        if (el) el.html(this.normalizeHtmlContent(component.getLabel()));
    }

    renderIcon(component, html) {
        let el = $(html).find('.cmln-tab-icon');
        if (el) el.html(this.normalizeHtmlContent(component.getIcon()));
    }

    htmlInserted(component) {
        let element = resolveElement(component);
        if (element != null) {
            this.dndBridge.attachSource(element, component);
            this.dndBridge.attachTarget(element, component);
        }
        $("#" + component.getID()).on('click', '.cmln-tab-close', {component: component}, this.actionPerformed);
    }

    htmlRemoved(component) {
        super.htmlRemoved(component);
        component.setSelected(false);
        let element = resolveElement(component);
        if (element != null) {
            this.dndBridge.detachSource(element);
            this.dndBridge.detachTarget(element);
        }
        $("#" + component.getID()).off('click', '.cmln-tab-close', this.actionPerformed);
    }

    actionPerformed(event) {
        let component = event.data.component;
        if (!component.isEnable()) {
            return;
        }
        let actionEvent = new ActionEvent(component, component.getActionCommand());
        component.actionPerformed(actionEvent);
    }

}
