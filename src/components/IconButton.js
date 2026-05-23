import AbstractButton from "./AbstractButton";
import IconButtonUI from "./ui/IconButtonUI";
import PropertyEvent from "./event/PropertyEvent";

export default class IconButton extends AbstractButton {

    constructor() {
        super();
    }

    init() {
        this.name = 'IconButton';
        this.icon;
        this.handler = this.createHandler();
        this.setUI(IconButtonUI.createUi(this));
    }

    setIcon(svg) {
        let oldValue = this.icon;
        this.icon = svg;
        let event = new PropertyEvent(this, 'ICON_CHANGED', oldValue, svg);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getIcon() {
        return this.icon;
    }

    hasCustomContent() {
        return this.getChildComponents().length > 0;
    }
}
