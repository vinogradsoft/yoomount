import ComponentUI from "./ComponentUI";
import container from '../html/slot-container.html';
import {assertRequiredRoles} from "./RoleContract";
import {setStateFlag} from "./StateContract";
import $ from "../../utils/DOMUtils.js";
import DraggableProgram from "../../dnd2/DraggableProgram";

var ui = null;

function normalizeHtmlContent(content) {
    if (content == null) {
        return "";
    }

    if (typeof content === "string") {
        let value = content.trim();
        if (value === "null" || value === "undefined") {
            return "";
        }
    }

    return content;
}

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll("\"", "&quot;")
        .replaceAll("'", "&#39;");
}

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
        return '[data-ym-role="slot-content"]';
    }

    getDefaultHeadSpaceSelector(component) {
        return '[data-ym-role="slot-head"]';
    }

    installModels(component) {
        let model = component.getModel();
        if (model == null) {
            throw new Error("Slot requires model before UI install");
        }
    }

    getTemplate(component) {
        if (component != null && component.template != null) {
            return component.template;
        }
        return container;
    }

    createHtml(component) {
        this.createHtmlFromTemplate(component, this.getTemplate(component));
        component.setDraggableProgram(new DraggableProgram('slot-root'))
        this.dragEngine.detectAndInstall(component);

        assertRequiredRoles("Slot", component.html, [
            "slot-root",
            "slot-content",
            "slot-head",
            "slot-title",
            "slot-icon"
        ]);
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
        if (el) el.html(normalizeHtmlContent(component.getLabel()));
    }

    resolveFallbackIconMarkup(component) {
        let candidates = [
            typeof component.getLabel === "function" ? component.getLabel() : null,
            typeof component.getPluginId === "function" ? component.getPluginId() : null
        ];

        for (let i = 0; i < candidates.length; i++) {
            let value = typeof candidates[i] === "string" ? candidates[i].trim() : "";
            if (value.length < 1) {
                continue;
            }

            let match = value.match(/[A-Za-zА-Яа-я0-9]/u);
            let glyph = match != null ? match[0].toUpperCase() : value[0].toUpperCase();
            return '<span class="cmln-slot-icon-fallback">' + escapeHtml(glyph) + '</span>';
        }

        return '<span class="cmln-slot-icon-fallback">?</span>';
    }

    renderIcon(component, html, icon) {
        let el = $(html).find('[data-ym-role="slot-icon"]');
        if (!el) {
            return;
        }

        let normalized = normalizeHtmlContent(icon);
        if (typeof normalized === "string" && normalized.trim().length > 0) {
            el.html(normalized);
            return;
        }

        el.html(this.resolveFallbackIconMarkup(component));
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'LABEL_CHANGED') {
            let slot = propertyEvent.getSource();
            this.renderLabel(slot, slot.getHtml());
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
