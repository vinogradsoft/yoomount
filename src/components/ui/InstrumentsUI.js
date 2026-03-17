import AbstractPanelUI from "./AbstractPanelUI";
import container from '../html/instruments-container.html';
import {assertRequiredRoles} from "./RoleContract";
import {setUiValue} from "./StateContract";
import $ from "../../utils/DOMUtils.js";

var ui = null;
export default class InstrumentsUI extends AbstractPanelUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new InstrumentsUI();
            return ui;
        }
        return ui;
    }
    getTemplate(component) {
        if (component != null && component.template != null) {
            return component.template;
        }
        return container;
    }
    createHtml(component) {
        this.createHtmlFromTemplate(component, this.getTemplate(component));
        assertRequiredRoles("Instruments", component.html, [
            "panel-root",
            "panel-slots"
        ]);
        setUiValue(component.html, "size-mode", "normal");
        if (typeof component.getPosition === "function") {
            setUiValue(component.html, "position", component.getPosition());
        }
    }

    executeHandle(e) {
        let id = $(e.currentTarget).attr('id');
        if (typeof id !== "string" || id.length < 1) {
            return true;
        }

        let component = e.data.component;
        if (typeof component.selectItemById === "function") {
            component.selectItemById(id);
        }
        return true;
    }

    htmlInserted(component) {
        $('#' + component.getId()).on('click', '[data-ym-role="tool-root"]', {component: component}, this.executeHandle);
    }

    htmlRemoved(component) {
        $('#' + component.getId()).off('click', this.executeHandle);
    }

    transform(component) {
        let html = component.getHtml();
        let rootElement = html != null && typeof html.get === "function" ? html.get() : null;
        if (!(rootElement instanceof Element) || typeof component.getTools !== "function") {
            return;
        }

        let selector = typeof component.getSpaceSelector === "function"
            ? component.getSpaceSelector()
            : '[data-ym-role="panel-slots"]';
        let slotsContainer = rootElement.matches(selector)
            ? rootElement
            : rootElement.querySelector(selector);
        if (!(slotsContainer instanceof Element)) {
            return;
        }

        let tools = component.getTools();
        for (let i = 0; i < tools.length; i++) {
            let tool = tools[i];
            let toolHtml = tool != null && tool.html != null
                ? tool.html
                : tool != null && typeof tool.getHtml === "function"
                    ? tool.getHtml()
                    : null;
            let toolElement = toolHtml != null && typeof toolHtml.get === "function" ? toolHtml.get() : null;
            if (!(toolElement instanceof Element)) {
                continue;
            }

            slotsContainer.appendChild(toolElement);
        }
    }

    getDefaultSpaceSelector(component) {
        return '[data-ym-role="panel-slots"]';
    }

    positionChanged(instruments, oldPos, newPos) {
        let html = instruments.getHtml();
        if (newPos === 'left' || newPos === 'right' || newPos === 'top' || newPos === 'bottom') {
            setUiValue(html, "position", newPos);
        }
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'PANEL_POSITION') {
            let instruments = propertyEvent.getSource();
            this.positionChanged(instruments, propertyEvent.getOldValue(), propertyEvent.getNewValue());
        }
    }

}
