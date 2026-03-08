import AbstractPanelUI from "./AbstractPanelUI";
import SingleSelectedModel from "../SingleSelectedModel";
import panelContainer from '../html/panel-container.html';
import arrowLeft from '../html/panel-icon-left.svg';
import arrowRight from '../html/panel-icon-right.svg';
import {assertRequiredRoles} from "./RoleContract";
import {setUiValue} from "./StateContract";
import $ from "../../utils/DOMUtils.js";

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

    createHtml(component) {
        component.html = $(panelContainer).attr('id', component.getId());
        assertRequiredRoles("Palettes", component.html, [
            "panel-root",
            "panel-slots",
            "panel-expand-trigger",
            "panel-collapse-trigger",
            "panel-minimize-trigger"
        ]);
        if (typeof component.getSizeMode === "function") {
            setUiValue(component.html, "size-mode", component.getSizeMode());
        }
        if (typeof component.getPosition === "function") {
            setUiValue(component.html, "position", component.getPosition());
        }
    }

    createModel(component) {
        return new SingleSelectedModel()
    }

    executeHandle(e) {
        let parents = $(e.target).parents('[data-ym-role="slot-root"]');
        if (!parents || parents.length === 0) {
            return true;
        }
        let id = parents[0].attr('id');
        let palettes = e.data.palettes;
        palettes.setSelected(palettes.getIndexOf(id));
    }

    htmlInserted(component) {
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

    htmlRemoved(component) {
        let id = '#' + component.getId();
        $(id).off('click', this.executeHandle);
        $(id + ' [data-ym-role="panel-expand-trigger"]').off('click');
        $(id + ' [data-ym-role="panel-collapse-trigger"]').off('click');
        $(id + ' [data-ym-role="panel-minimize-trigger"]').off('click');
    }

    transform(component) {
        let model = component.selectedModel;
        if (model) {
            let idx = component.selectedModel.getSelectedIndex();
            let children = component.getComponents();
            for (let i = 0; i < children.length; i++) {
                if (i !== idx) {
                    children[i].setSelected(false);
                } else {
                    let childComponent = children[i];
                    childComponent.isSelected(i) ? childComponent.setSelected(false) : childComponent.setSelected(true);
                }
            }
        }
    }

    getDefaultSpaceSelector(component) {
        return '[data-ym-role="panel-slots"]';
    }

    positionChanged(palettes, oldPos, newPos) {
        let html = palettes.getHtml();
        if (newPos === 'left' || newPos === 'right' || newPos === 'top' || newPos === 'bottom') {
            setUiValue(html, "position", newPos);
        }
        if (newPos === 'min' || newPos === 'normal' || newPos === 'max') {
            setUiValue(html, "size-mode", newPos);
        }
        palettes.getSelectedModel().clearSelection();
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
