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
        let event = new PropertyEvent(this, 'RIGHT_POSITION', oldValue, index);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    toConfig({legacy = false} = {}) {
        let selfEnv = {};
        let childKey = legacy ? 'childs' : 'children';
        selfEnv.component = this.constructor.name;
        selfEnv.space = this.getInsertSpaceSelector();
        let max = this.components.length;
        if (max > 0) {
            selfEnv[childKey] = [];
            for (let i = 0; i < max; i++) {
                let component = this.components[i];
                let componentEnv = component.toConfig({legacy: legacy});
                componentEnv.space = 'default';
                selfEnv[childKey].push(componentEnv);
            }
        }
        return selfEnv;
    }
}

TopBar.componentName = 'TopBar';
