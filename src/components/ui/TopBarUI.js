import ComponentUI from "./ComponentUI";
import container from '../html/top-bar/top-bar-container.html';
import $ from "jquery";

var ui = null;
export default class TopBarUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(comp) {
        if (ui == null) {
            ui = new TopBarUI();
            return ui;
        }
        return ui;
    }

    createHtml(comp) {
        comp.html = $(container).attr('id', comp.getID());
    }

}
