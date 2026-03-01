import ComponentUI from "./ComponentUI";
import container from "../html/contribution-panel-host.html";
import $ from "../../utils/DOMUtils.js";

export default class ContributionPanelHostUI extends ComponentUI {

    static createUi() {
        return new ContributionPanelHostUI();
    }

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
        this.renderPosition(component);
    }

    getDefaultSpaceSelector() {
        return '.cmln-contribution-panel-host-body';
    }

    firePropertyChange(propertyEvent) {
        if (propertyEvent.getPropertyName() === 'POSITION_CHANGED') {
            this.renderPosition(propertyEvent.getSource());
        }
    }

    renderPosition(component) {
        let html = component.getHtml();
        if (html == null) {
            return;
        }

        let position = typeof component.getPosition === 'function' ? component.getPosition() : 'right';
        $(html).removeClass('cmln-left');
        $(html).removeClass('cmln-right');
        $(html).addClass('cmln-' + position);
    }
}
