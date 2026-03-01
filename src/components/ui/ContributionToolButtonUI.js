import ComponentUI from "./ComponentUI";
import container from "../html/contribution-tool-button.html";
import $ from "../../utils/DOMUtils.js";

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

export default class ContributionToolButtonUI extends ComponentUI {

    constructor() {
        super();
        this.handlers = new WeakMap();
    }

    static createUi() {
        return new ContributionToolButtonUI();
    }

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
        this.render(component);
    }

    htmlInserted(component) {
        let element = resolveElement(component);
        if (element == null) {
            return;
        }

        let clickHandler = function (event) {
            event.preventDefault();
            component.triggerAction();
        };
        element.addEventListener('click', clickHandler);
        this.handlers.set(element, {
            clickHandler: clickHandler
        });
    }

    htmlRemoved(component) {
        let element = resolveElement(component);
        if (element == null) {
            return;
        }

        let handlers = this.handlers.get(element);
        if (handlers == null) {
            return;
        }

        element.removeEventListener('click', handlers.clickHandler);
        this.handlers.delete(element);
    }

    componentVisible(event) {
        super.componentVisible(event);
        this.render(event.getSource());
    }

    render(component) {
        let root = component.getHtml();
        if (root == null) {
            return;
        }

        let label = typeof component.getLabel === 'function' ? component.getLabel() : '';
        let description = typeof component.getDescription === 'function' ? component.getDescription() : '';
        let disabled = typeof component.isDisabled === 'function' ? component.isDisabled() : false;

        let labelEl = root.find('.cmln-contribution-tool-button-label');
        if (labelEl != null) {
            labelEl.html(label);
        }

        let descriptionEl = root.find('.cmln-contribution-tool-button-description');
        if (descriptionEl != null) {
            descriptionEl.html(description);
            if (typeof descriptionEl.css === 'function') {
                descriptionEl.css('display', description.length > 0 ? '' : 'none');
            }
        }

        let element = resolveElement(component);
        if (element != null) {
            element.disabled = disabled === true;
        }
    }
}
