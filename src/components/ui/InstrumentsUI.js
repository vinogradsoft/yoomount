import AbstractPanelUI from "./AbstractPanelUI";
import SelectedInstrumentsModel from "../SelectedInstrumentsModel";
import container from '../html/instruments/instruments-container.html';
import $ from "jquery";

var ui = null;
export default class InstrumentsUI extends AbstractPanelUI {

    constructor() {
        super();
    }

    static createUi(comp) {
        if (ui == null) {
            ui = new InstrumentsUI();
            return ui;
        }
        return ui;
    }

    createHtml(comp) {
        comp.html = $(container).attr('id', comp.getID());
    }

    createModel(comp) {
        return new SelectedInstrumentsModel();
    }

    executeHandle(e) {
        let id = $(e.currentTarget).attr('id');

        let component = e.data.component;
        let idx = component.getModel().getIndexOfId(id);
        let selModel = component.getSelectedModel();

        if (selModel.isDisabled(idx)) {
            return true;
        }

        if (selModel.getSelectedIndex() === idx) {
            return true;
        }

        selModel.setSelectedIndex(idx);
    }

    htmlInserted(component) {
        var id = component.getID();
        $('#' + id).on('click', '.cmln-slot', {component: component}, this.executeHandle);
    }

    htmlRemoved(component) {
        var id = component.getID();
        $('#' + id).off('click', this.executeHandle);
    }

    transform(comp) {
        let model = comp.getModel();

        if (model == null) {
            return;
        }

        let selectedModel = comp.selectedModel;
        let compHtml = comp.getHtml();

        let renderer = comp.getRenderer();
        let max = model.getCount();
        let html = [];
        for (let i = 0; i < max; i++) {
            let item = model.getItemAt(i);
            let idx = selectedModel.getSelectedIndex();

            let isSelected = false;
            if (i === idx) {
                isSelected = true;
            }

            let h = renderer.getVisualizeHtml(comp, i, item, isSelected);
            html.push(h);
        }
        let container = $(compHtml).find(comp.getChildsIndicate());
        $(container).html(html);
    }

    getDefaultChildsIndicate(comp) {
        return '.cmln-slots';
    }

    positionChanged(instruments, oldPos, newPos) {
        let html = instruments.getHtml();
        $(html).removeClass('cmln-' + oldPos);
        $(html).addClass('cmln-' + newPos);
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name == 'PANEL_POSITION') {
            let instruments = proppertyEvent.getSource();
            this.positionChanged(instruments, proppertyEvent.getOldValue(), proppertyEvent.getNewValue());
        }
    }

}

