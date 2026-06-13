import Container from "./Container";
import TopBarUI from "./ui/TopBarUI";
import PropertyEvent from "./event/PropertyEvent";

export default class TopBar extends Container {

    constructor() {
        super();
        this.name = "TopBar";
        this.init();
        this.rightPositionIndex;
    }

    init() {
        //this.visible = false;
        this.setUI(TopBarUI.createUi(this));
    }

    setRightPositionOf(index) {
        let oldValue = this.rightPositionIndex;
        this.rightPositionIndex = index;
        let event = new PropertyEvent(this, 'RIGHT_POSITION', oldValue, index);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    toConfig() {
        return super.toConfig();
    }
}

TopBar.componentName = 'TopBar';
