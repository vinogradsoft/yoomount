import AbstractPanelUI from "./AbstractPanelUI";
import SelectedInstrumentsModel from "../SelectedInstrumentsModel";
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

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
        assertRequiredRoles("Instruments", component.html, [
            "panel-root",
            "panel-slots"
        ]);
        setUiValue(component.html, "size-mode", "normal");
        if (typeof component.getPosition === "function") {
            setUiValue(component.html, "position", component.getPosition());
        }
    }

    createModel(component) {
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
        $('#' + component.getID()).on('click', '[data-ym-role="tool-root"]', {component: component}, this.executeHandle);
    }

    htmlRemoved(component) {
        $('#' + component.getID()).off('click', this.executeHandle);
    }

    transform(component) {
        let model = component.getModel();

        if (model == null) {
            return;
        }

        let selectedModel = component.selectedModel;
        let compHtml = component.getHtml();

        let renderer = component.getRenderer();
        let max = model.getCount();
        let html = [];
        for (let i = 0; i < max; i++) {
            let item = model.getItemAt(i);
            let idx = selectedModel.getSelectedIndex();

            let isSelected = false;
            if (i === idx) {
                isSelected = true;
            }

            let h = renderer.getVisualizeHtml(component, i, item, isSelected);
            html.push(h);
        }
        let container = $(compHtml).find(component.getSpaceSelector());
        if (container) {
            container.empty();
            for (let el of html) {
                container.append(el);
            }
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
