import Container from "./Container";
import TabUI from "./ui/TabUI";
import Tool from "./Tool";
import PropertyEvent from "./event/PropertyEvent";

export default class Tab extends Tool {

    constructor() {
        super();
    }

    init() {
        this.handler = this.createHandler();
        this.setUI(TabUI.createUi(this));
    }

    setTooltipText(text) {
        this.model.setTooltipText(text);
    }

    getTooltipText(text) {
        this.model.getTooltipText(text);
    }

}
