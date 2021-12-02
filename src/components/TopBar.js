import Container from "./Container";
import TopBarUI from "./ui/TopBarUI";
import PropertyEvent from "./event/PropertyEvent";

export default class TopBar extends Container {

    constructor() {
        super();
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
        let evt = new PropertyEvent(this, 'RIGHT_POSITION', oldValue, index);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    toEnvironment() {
        let senv = {};
        senv.component = this.constructor.name;
        senv.space = this.getIndicateInsert();
        let max = this.components.length;
        if (max > 0) {
            senv.childs = [];
            for (let i = 0; i < max; i++) {
                let component = this.components[i];
                let cenv = component.toEnvironment();
                cenv.space = 'default';
                senv.childs.push(cenv);
            }
        }
        return senv;
    }
}

