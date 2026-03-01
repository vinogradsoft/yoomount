import Container from "./Container";
import ContributionPanelHostUI from "./ui/ContributionPanelHostUI";
import PropertyEvent from "./event/PropertyEvent";

function normalizePosition(value) {
    return value === 'left' ? 'left' : 'right';
}

export default class ContributionPanelHost extends Container {

    constructor({position = 'right'} = {}) {
        super();
        this.position = normalizePosition(position);
        this.setUI(ContributionPanelHostUI.createUi(this));
        this.setPosition(position);
    }

    getName() {
        return 'ContributionPanelHost';
    }

    setPosition(position) {
        let normalized = normalizePosition(position);
        let oldValue = this.position;
        this.position = normalized;
        let event = new PropertyEvent(this, 'POSITION_CHANGED', oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getPosition() {
        return this.position;
    }
}
