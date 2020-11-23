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
        var evt = new PropertyEvent(this, 'MASTER_CHANGED', oldValue, master);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getMaster() {
        return this.master;
    }

    setChildsIndicateOfLeft(indicate) {
        let oldValue = this.childsIndicateLeft;
        this.childsIndicateLeft = indicate;
        var evt = new PropertyEvent(this, 'CHILDS_INDICATE_LEFT_CHANGED', oldValue, indicate);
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
        var evt = new PropertyEvent(this, 'CHILDS_INDICATE_RIGHT_CHANGED', oldValue, indicate);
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
        var evt = new PropertyEvent(this, 'CHILDS_INDICATE_TOP_CHANGED', oldValue, indicate);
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
        var evt = new PropertyEvent(this, 'CHILDS_INDICATE_BOTTOM_CHANGED', oldValue, indicate);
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
        var evt = new PropertyEvent(this, this.contextSupport.COMPONENT_ADDED, null, component);
        this.contextSupport.getSupport(this).executEvent(evt);
        component.setParent(this);
    }

    buildOf(environment) {
        let object = environment.getEnvironment();
        this.name = object.name;
        this.title = object.title;
        this.description = object.description;
        this.setIndicateInsert(object.space);
        let evts = new ComponentEvent(environment, {}, 'COMPONENTS_START_CREATED', this);
        environment.fireCreatedStart(evts);
        super.buildOf(environment);
        let evt = new ComponentEvent(environment, {}, 'COMPONENTS_CREATED', this);
        environment.fireCreatedComplete(evt);
    }

    toEnvironment() {
        let senv = {};
        senv.name = this.name;
        senv.title = this.title;
        senv.description = this.description;
        senv.space = this.getIndicateInsert();
        let max = this.components.length;
        if (max > 0) {
            senv.childs = [];
            for (var i = 0; i < max; i++) {
                let component = this.components[i];
                let cenv = component.toEnvironment();

                if (cenv.space === this.getChildsIndicateOfLeft()) {
                    cenv.space = 'left';
                } else if (cenv.space === this.getChildsIndicateOfRight()) {
                    cenv.space = 'right';
                } else if (cenv.space === this.getChildsIndicateOfTop()) {
                    cenv.space = 'top';
                } else if (cenv.space === this.getChildsIndicateOfBottom()) {
                    cenv.space = 'bottom';
                } else if (cenv.space === this.getChildsIndicate()) {
                    cenv.space = 'center';
                } else {
                    cenv.space = 'default';
                }
                senv.childs.push(cenv);
            }
        }
        return senv;
    }

}

