import container from '../html/tab-container.html';
import Model from "../TabModel";
import ActionEvent from "../event/ActionEvent";
import ToolUI from "./ToolUI";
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

function resolveTargetElement(component) {
    let root = resolveElement(component);
    if (root != null && typeof root.querySelector === 'function') {
        return root.querySelector('[data-ym-role="tab-drop-target"]');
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
        assertRequiredRoles("Tab", component.html, [
            "tab-root",
            "tab-icon",
            "tab-title",
            "tab-close-trigger",
            "tab-drop-target"
        ]);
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
            setStateFlag(html, "disabled", false);
        } else {
            setStateFlag(html, "disabled", true);
            setStateFlag(html, "selected", false);
        }

        let selected = model.isSelected();

        if (selected && enabled) {
            setStateFlag(html, "selected", true);
        } else {
            setStateFlag(html, "selected", false);
        }

        this.renderLabel(component, html);
        this.renderIcon(component, html);
        this.renderClosable(component, html);
    }

    renderLabel(component, html) {
        let el = $(html).find('[data-ym-role="tab-title"]');
        if (el) el.html(this.normalizeHtmlContent(component.getLabel()));
    }

    renderIcon(component, html) {
        let el = $(html).find('[data-ym-role="tab-icon"]');
        if (el) el.html(this.normalizeHtmlContent(component.getIcon()));
    }

    renderClosable(component, html) {
        let closable = typeof component.isClosable === 'function' ? component.isClosable() : true;
        let closeEl = $(html).find('[data-ym-role="tab-close-trigger"]');
        if (!closeEl) {
            return;
        }
        if (closable) {
            closeEl.css('display', 'flex');
            setStateFlag(html, "closable", true);
        } else {
            closeEl.css('display', 'none');
            setStateFlag(html, "closable", false);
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
        $("#" + component.getID()).on('click', '[data-ym-role="tab-close-trigger"]', {component: component}, this.actionPerformed);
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
        $("#" + component.getID()).off('click', '[data-ym-role="tab-close-trigger"]', this.actionPerformed);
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
