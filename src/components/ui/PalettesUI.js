import AbstractPanelUI from "./AbstractPanelUI";
import SingleSelectedModel from "../SingleSelectedModel";
import panelContainer from '../html/panel/panel-container.html';
import arrowLeft from '../html/panel/icons/left.svg';
import arrowRight from '../html/panel/icons/right.svg';
import $ from "jquery";

var ui = null;
export default class PalettesUI extends AbstractPanelUI {

    constructor() {
        super();
        this.positionHandler = new PositionHandler();
    }

    static createUi(comp) {
        if (ui == null) {
            ui = new PalettesUI();
            return ui;
        }
        return ui;
    }

    createHtml(comp) {
        comp.html = $(panelContainer).attr('id', comp.getID());
    }

    createModel(comp) {
        return new SingleSelectedModel()
    }

    executeHandle(e) {
        let parent = $(e.target).parents('.cmln-slot');
        if (!parent) {
            return true;
        }
        let id = parent.attr('id');
        let palettes = e.data.palettes;
        palettes.setSelected(palettes.getIndexOf(id));
    }

    htmlInserted(component) {
        var id = component.getID();
        $('#' + id + ' .cmln-divider-top.cmln-expand').on('click', function (e) {
            component.setSizeMode('max');
        });

        $('#' + id + ' .cmln-divider-top.cmln-collapse').on('click', function (e) {
            component.setSizeMode('normal');
        });

        $('#' + id + ' .cmln-divider-horisontal').on('click', function (e) {
            component.setSizeMode('min');
        });

        $('#' + id).on('click', '.cmln-icon', {palettes: component}, this.executeHandle);
    }

    htmlRemoved(component) {
        var id = component.getID();
        $('#' + id).off('click', this.executeHandle);
        $('#' + id + ' .cmln-divider-top.cmln-expand').off('click');
        $('#' + id + ' .cmln-divider-top.cmln-collapse').off('click');
        $('#' + id + ' .cmln-divider-horisontal').off('click');
    }

    transform(comp) {
        let model = comp.selectedModel;
        if (model) {
            let idx = comp.selectedModel.getSelectedIndex();
            let cpmps = comp.getComponents();
            for (let i = 0; i < cpmps.length; i++) {
                if (i !== idx) {
                    cpmps[i].setSelected(false);
                } else {
                    let c = cpmps[i];
                    c.isSelected(i) ? c.setSelected(false) : c.setSelected(true);
                }
            }
        }
    }

    getDefaultChildsIndicate(comp) {
        return '.cmln-slots';
    }

    positionChanged(palettes, oldPos, newPos) {
        let html = palettes.getHtml();
        $(html).removeClass('cmln-' + oldPos);
        $(html).addClass('cmln-' + newPos);
        palettes.getSelectedModel().clearSelection();
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name == 'SIZE_MODE_CHANGED') {

            let palettes = proppertyEvent.getSource();
            this.positionChanged(palettes, proppertyEvent.getOldValue(), proppertyEvent.getNewValue());

        } else if (name == 'PANEL_POSITION') {

            let palettes = proppertyEvent.getSource();
            this.positionChanged(palettes, proppertyEvent.getOldValue(), proppertyEvent.getNewValue());
            this.positionHandler.setPosition(proppertyEvent.getNewValue(), palettes);
        }
    }

}

class PositionHandler {

    setPosition(position, comp) {
        let html = comp.getHtml();
        if (position === 'left') {
            $(html).find('.cmln-divider-top.cmln-expand').html(arrowRight);
            $(html).find('.cmln-divider-top.cmln-collapse').html(arrowLeft);
        } else if (position === 'right') {
            $(html).find('.cmln-divider-top.cmln-expand').html(arrowLeft);
            $(html).find('.cmln-divider-top.cmln-collapse').html(arrowRight);
        }
    }

}
