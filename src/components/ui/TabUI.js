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

function resolveTargetElement(component) {
    let root = resolveElement(component);
    if (root != null && typeof root.querySelector === 'function') {
        let target = root.querySelector('.cmln-tab-content');
        if (target != null) {
            return target;
        }
    }

    return root;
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
        this.renderClosable(component, html);
    }

    renderLabel(component, html) {
        let el = $(html).find('.cmln-tab-text');
        if (el) el.html(this.normalizeHtmlContent(component.getLabel()));
    }

    renderIcon(component, html) {
        let el = $(html).find('.cmln-tab-icon');
        if (el) el.html(this.normalizeHtmlContent(component.getIcon()));
    }

    renderClosable(component, html) {
        let closable = typeof component.isClosable === 'function' ? component.isClosable() : true;
        let closeEl = $(html).find('.cmln-tab-close');
        if (!closeEl) {
            return;
        }
        if (closable) {
            closeEl.css('display', 'flex');
            $(html).removeClass('cmln-tab-not-closable');
        } else {
            closeEl.css('display', 'none');
            $(html).addClass('cmln-tab-not-closable');
        }
    }

    htmlInserted(component) {
        let sourceElement = resolveElement(component);
        let targetElement = resolveTargetElement(component);
        if (sourceElement != null) {
            this.dndBridge.attachSource(sourceElement, component);
        }
        if (targetElement != null) {
            this.dndBridge.attachTarget(targetElement, component);
        }
        $("#" + component.getID()).on('click', '.cmln-tab-close', {component: component}, this.actionPerformed);
    }

    htmlRemoved(component) {
        super.htmlRemoved(component);
        component.setSelected(false);
        let sourceElement = resolveElement(component);
        let targetElement = resolveTargetElement(component);
        if (sourceElement != null) {
            this.dndBridge.detachSource(sourceElement);
        }
        if (targetElement != null) {
            this.dndBridge.detachTarget(targetElement);
        }
        $("#" + component.getID()).off('click', '.cmln-tab-close', this.actionPerformed);
    }

    actionPerformed(event) {
        let component = event.data.component;
        if (!component.isEnable()) {
            return;
        }
        if (typeof component.isClosable === 'function' && !component.isClosable()) {
            return;
        }
        let actionEvent = new ActionEvent(component, component.getActionCommand());
        component.actionPerformed(actionEvent);
    }

}
