import ModelEvent from "./event/ModelEvent";
import ToolModel from "./ToolModel";

export default class TabModel extends ToolModel {

    constructor() {
        super();
        this.tooltipText;
    }

    setTooltipText(text) {
        this.tooltipText = text;
        let e = new ModelEvent(this, {toolTipText: text}, 'TOOLTIP_TEXT_CHANGED');
        this.fireStateChanged(e);
    }

    getTooltipText() {
        return this.tooltipText;
    }

}