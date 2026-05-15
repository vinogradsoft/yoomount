import AbstractPanelUI from "./AbstractPanelUI";
import panelContainer from '../html/panel-container.html';
import arrowLeft from '../html/panel-icon-left.svg';
import arrowRight from '../html/panel-icon-right.svg';
import {createRoleTemplate} from "./RoleTemplate";
import {setUiValue} from "./StateContract";
import $ from "../../utils/DOMUtils.js";
import PalettesDropZone from "../../dnd2/PalettesDropZone";

const PALETTES_ROLE_TEMPLATE = createRoleTemplate({
    html: panelContainer,
    roles: {
        default: '[data-ym-role="panel-slots"]'
    },
    defaultRole: 'default',
    requiredRoles: ['panel-root', 'panel-slots', 'panel-expand-trigger', 'panel-collapse-trigger', 'panel-minimize-trigger']
});

var ui = null;
export default class PalettesUI extends AbstractPanelUI {

    constructor() {
        super();
        this.positionHandler = new PositionHandler();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new PalettesUI();
            return ui;
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return PALETTES_ROLE_TEMPLATE;
    }

    createHtml(component) {
        super.createHtml(component);
        component.setDropZoneProgram('slots', new PalettesDropZone())
        this.dragEngine.detectAndInstall(component);
        if (typeof component.getSizeMode === "function") {
            setUiValue(component.html, "size-mode", component.getSizeMode());
        }
        if (typeof component.getPosition === "function") {
            setUiValue(component.html, "position", component.getPosition());
        }
    }

    executeHandle(e) {
        let parents = $(e.target).parents('[data-ym-role="slot-root"]');
        if (!parents || parents.length === 0) {
            return true;
        }
        let id = parents[0].attr('id');
        let palettes = e.data.palettes;
        if (typeof palettes.toggleSlotSelectionById === "function") {
            palettes.toggleSlotSelectionById(id);
        } else if (typeof palettes.selectSlotById === "function") {
            palettes.selectSlotById(id);
        }
        return true;
    }

    installDomListeners(component) {
        let id = '#' + component.getId();
        $(id + ' [data-ym-role="panel-expand-trigger"]').on('click', function (e) {
            component.setSizeMode('max');
        });

        $(id + ' [data-ym-role="panel-collapse-trigger"]').on('click', function (e) {
            component.setSizeMode('normal');
        });

        $(id + ' [data-ym-role="panel-minimize-trigger"]').on('click', function (e) {
            component.setSizeMode('min');
        });

        $(id).on('click', '[data-ym-role="slot-icon"]', {palettes: component}, this.executeHandle);
    }

    uninstallDomListeners(component) {
        let id = '#' + component.getId();
        $(id).off('click', this.executeHandle);
        $(id + ' [data-ym-role="panel-expand-trigger"]').off('click');
        $(id + ' [data-ym-role="panel-collapse-trigger"]').off('click');
        $(id + ' [data-ym-role="panel-minimize-trigger"]').off('click');
    }

    htmlInserted(component) {
        super.htmlInserted(component);
    }

    htmlRemoved(component) {
        super.htmlRemoved(component);
    }

    transform(component) {
        let html = component.getHtml();
        let rootElement = html != null && typeof html.get === "function" ? html.get() : null;
        if (!(rootElement instanceof Element)) {
            return;
        }

        let selector = this.getDefaultRoleSelector(component, 'default');
        let slotsContainer = rootElement.matches(selector)
            ? rootElement
            : rootElement.querySelector(selector);
        if (!(slotsContainer instanceof Element) || typeof component.getSlots !== "function") {
            return;
        }

        let slots = component.getSlots();
        for (let i = 0; i < slots.length; i++) {
            let slot = slots[i];
            let slotHtml = slot != null && slot.html != null
                ? slot.html
                : slot != null && typeof slot.getHtml === "function"
                    ? slot.getHtml()
                    : null;
            let slotElement = slotHtml != null && typeof slotHtml.get === "function" ? slotHtml.get() : null;
            if (!(slotElement instanceof Element)) {
                continue;
            }

            slotsContainer.appendChild(slotElement);
        }
    }

    positionChanged(palettes, oldPos, newPos) {
        let html = palettes.getHtml();
        if (newPos === 'left' || newPos === 'right' || newPos === 'top' || newPos === 'bottom') {
            setUiValue(html, "position", newPos);
        }
        if (newPos === 'min' || newPos === 'normal' || newPos === 'max') {
            setUiValue(html, "size-mode", newPos);
        }
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'SIZE_MODE_CHANGED') {

            let palettes = propertyEvent.getSource();
            this.positionChanged(palettes, propertyEvent.getOldValue(), propertyEvent.getNewValue());

        } else if (name === 'PANEL_POSITION') {

            let palettes = propertyEvent.getSource();
            this.positionChanged(palettes, propertyEvent.getOldValue(), propertyEvent.getNewValue());
            this.positionHandler.setPosition(propertyEvent.getNewValue(), palettes);
        }
    }

}

class PositionHandler {

    setPosition(position, component) {
        let html = component.getHtml();
        if (position === 'left') {
            let expand = $(html).find('[data-ym-role="panel-expand-trigger"]');
            let collapse = $(html).find('[data-ym-role="panel-collapse-trigger"]');
            if (expand) expand.html(arrowRight);
            if (collapse) collapse.html(arrowLeft);
        } else if (position === 'right') {
            let expand = $(html).find('[data-ym-role="panel-expand-trigger"]');
            let collapse = $(html).find('[data-ym-role="panel-collapse-trigger"]');
            if (expand) expand.html(arrowLeft);
            if (collapse) collapse.html(arrowRight);
        }
    }

}
