import ComponentUI from "./ComponentUI";
import container from "../html/contribution-panel-card.html";
import $ from "../../utils/DOMUtils.js";

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export default class ContributionPanelCardUI extends ComponentUI {

    static createUi() {
        return new ContributionPanelCardUI();
    }

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
        this.render(component);
    }

    componentVisible(event) {
        super.componentVisible(event);
        this.render(event.getSource());
    }

    render(component) {
        let root = component.getHtml();
        if (root == null || typeof root.html !== 'function') {
            return;
        }

        let rows = component.getRows().map(function (row) {
            return ''
                + '<div class="cmln-contribution-panel-card-row">'
                + '  <div class="cmln-contribution-panel-card-key">' + escapeHtml(row.label) + '</div>'
                + '  <div class="cmln-contribution-panel-card-value">' + escapeHtml(row.value) + '</div>'
                + '</div>';
        }).join('');

        root.html(
            '<div class="cmln-contribution-panel-card-shell">'
            + '  <div class="cmln-contribution-panel-card-title">' + escapeHtml(component.getTitle()) + '</div>'
            + '  <div class="cmln-contribution-panel-card-subtitle">' + escapeHtml(component.getSubtitle()) + '</div>'
            + '  <div class="cmln-contribution-panel-card-rows">' + rows + '</div>'
            + '</div>'
        );
    }
}
