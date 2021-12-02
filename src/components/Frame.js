import Container from "./Container";
import FrameUI from "./ui/FrameUI";
import PropertyEvent from "./event/PropertyEvent";
import ComponentEvent from "./event/ComponentEvent";

export default class Frame extends Container {

    constructor() {
        super();
        this.master;
        this.childsIndicateTop = null;
        this.childsIndicateLeft = null;
        this.childsIndicateRight = null;
        this.childsIndicateBottom = null;
        this.name;
        this.title;
        this.description;
        this.init();
    }

    init() {
        this.visible = false;
        this.setUI(FrameUI.createUi(this));
    }

    setName(name) {
        this.name = name;
    }

    getName() {
        return this.name;
    }

    setTitle(title) {
        this.title = title;
    }

    getTitle() {
        return this.title;
    }

    setDescription(description) {
        this.description = description;
    }

    getDescription() {
        return this.description;
    }

    setMaster(master) {
        let oldValue = this.master;
        this.master = master;
        let evt = new PropertyEvent(this, 'MASTER_CHANGED', oldValue, master);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getMaster() {
        return this.master;
    }

    setChildsIndicateOfLeft(indicate) {
        let oldValue = this.childsIndicateLeft;
        this.childsIndicateLeft = indicate;
        let evt = new PropertyEvent(this, 'CHILDS_INDICATE_LEFT_CHANGED', oldValue, indicate);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getChildsIndicateOfLeft() {
        if (this.childsIndicateLeft === null) {
            return this.ui.getDefaultChildsIndicateLeft(this);
        }
        return this.childsIndicateLeft;
    }

    setChildsIndicateOfRight(indicate) {
        let oldValue = this.childsIndicateRight;
        this.childsIndicateRight = indicate;
        let evt = new PropertyEvent(this, 'CHILDS_INDICATE_RIGHT_CHANGED', oldValue, indicate);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getChildsIndicateOfRight() {
        if (this.childsIndicateRight === null) {
            return this.ui.getDefaultChildsIndicateRight(this);
        }
        return this.childsIndicateRight;
    }

    setChildsIndicateOfTop(indicate) {
        let oldValue = this.childsIndicateTop;
        this.childsIndicateTop = indicate;
        let evt = new PropertyEvent(this, 'CHILDS_INDICATE_TOP_CHANGED', oldValue, indicate);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getChildsIndicateOfTop() {
        if (this.childsIndicateTop === null) {
            return this.ui.getDefaultChildsIndicateTop(this);
        }
        return this.childsIndicateTop;
    }

    setChildsIndicateOfBottom(indicate) {
        let oldValue = this.childsIndicateBottom;
        this.childsIndicateBottom = indicate;
        let evt = new PropertyEvent(this, 'CHILDS_INDICATE_BOTTOM_CHANGED', oldValue, indicate);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getChildsIndicateOfBottom() {
        if (this.childsIndicateBottom === null) {
            return this.ui.getDefaultChildsIndicateBottom(this);
        }
        return this.childsIndicateBottom;
    }

    addTo(space, component) {
        if (component === this) {
            throw new Error('Component ' + component + " added himself!");
        }
        let parent = component.getParent();
        if (parent != null) {
            parent.removeComponentOf(component.getID());
        }

        if (space === 'left') {
            component.setIndicateInsert(this.getChildsIndicateOfLeft());
        } else if (space === 'right') {
            component.setIndicateInsert(this.getChildsIndicateOfRight());
        } else if (space === 'top') {
            component.setIndicateInsert(this.getChildsIndicateOfTop());
        } else if (space === 'bottom') {
            component.setIndicateInsert(this.getChildsIndicateOfBottom());
        } else if (space === 'center') {
            component.setIndicateInsert(this.getChildsIndicate());
        } else {
            component.setIndicateInsert(this.getChildsIndicate());
        }

        this.components.push(component);
        let evt = new PropertyEvent(this, this.contextSupport.COMPONENT_ADDED, null, component);
        this.contextSupport.getSupport(this).executEvent(evt);
        component.setParent(this);
    }

    buildOf(environment) {
        let object = environment.getEnvironment();
        this.name = object.name;
        this.title = object.title;
        this.description = object.description;
        this.setIndicateInsert(object.space);
        let eventStartCreated = new ComponentEvent(environment, {}, 'COMPONENTS_START_CREATED', this);
        environment.fireCreatedStart(eventStartCreated);
        super.buildOf(environment);
        let eventCreated = new ComponentEvent(environment, {}, 'COMPONENTS_CREATED', this);
        environment.fireCreatedComplete(eventCreated);
    }

    toEnvironment() {
        let selfEnv = {};
        selfEnv.name = this.name;
        selfEnv.title = this.title;
        selfEnv.description = this.description;
        selfEnv.space = this.getIndicateInsert();
        let max = this.components.length;
        if (max > 0) {
            selfEnv.childs = [];
            for (let i = 0; i < max; i++) {
                let component = this.components[i];
                let componentEnv = component.toEnvironment();

                if (componentEnv.space === this.getChildsIndicateOfLeft()) {
                    componentEnv.space = 'left';
                } else if (componentEnv.space === this.getChildsIndicateOfRight()) {
                    componentEnv.space = 'right';
                } else if (componentEnv.space === this.getChildsIndicateOfTop()) {
                    componentEnv.space = 'top';
                } else if (componentEnv.space === this.getChildsIndicateOfBottom()) {
                    componentEnv.space = 'bottom';
                } else if (componentEnv.space === this.getChildsIndicate()) {
                    componentEnv.space = 'center';
                } else {
                    componentEnv.space = 'default';
                }
                selfEnv.childs.push(componentEnv);
            }
        }
        return selfEnv;
    }

}

