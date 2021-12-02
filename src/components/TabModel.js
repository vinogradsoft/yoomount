import ModelEvent from "./event/ModelEvent";
import ToolModel from "./ToolModel";

export default class TabModel extends ToolModel {

    constructor() {
        super();
        this.tooltipText;
    }

    setTooltipText(text) {
        this.tooltipText = text;
        let event = new ModelEvent(this, {toolTipText: text}, 'TOOLTIP_TEXT_CHANGED');
        this.fireStateChanged(event);
    }

    getTooltipText() {
        return this.tooltipText;
    }

}