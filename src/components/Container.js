import Component from "./Component";
import PropertyEvent from "./event/PropertyEvent";
import DocumentEvent from "./event/DocumentEvent";
import ComponentEvent from "./event/ComponentEvent";

export default class Container extends Component {

    constructor() {
        super();
        this.components = [];
        this.hierarchyManager;
        this.layoutManager;
        this.parent = null;
        this.childsIndicate = null;
    }

    setChildsIndicate(indicate) {
        let oldValue = this.childsIndicate;
        this.childsIndicate = indicate;
        var evt = new PropertyEvent(this, 'CHILDS_INDICATE_CHANGED', oldValue, indicate);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getChildsIndicate() {
        if (this.childsIndicate === null) {
            return this.ui.getDefaultChildsIndicate(this);
        }
        return this.childsIndicate;
    }

    transformAll(initiator) {
        if (this.components.length === 0) {
            return false;
        }
        this.layoutManager.layout(this);
        this.hierarchyManager.buildHierarchy(this.components, initiator);
    }

    transform(initiator) {
        this.transformAll(initiator);
        this.ui.transform(this);
    }

    getTopAncestor() {
        var p = this.getParent();
        if (p === null) {
            return this;
        }
        return this.getParent().getTopAncestor();
    }

    insertToDocument() {
        this.setDocumentInserted(true);
        let e = new DocumentEvent(this, this.getParent(), this);
        this.fireInsertHtmlToDocument(e);
        this.insertChildsToDocument();
    }

    insertChildsToDocument() {
        for (var component of this.components) {
            component.insertToDocument();
        }
    }

    removeFromDocument() {
        this.setDocumentInserted(false);
        let e = new DocumentEvent(this, this.getParent(), this);
        this.fireRemoveHtmlFromDocument(e);
        this.removeChildsFromDocument();
    }

    removeChildsFromDocument() {
        for (var component of this.components) {
            component.removeFromDocument();
        }
    }

    setParent(parent) {
        var oldValue = this.parent;
        this.parent = parent;
        var evt = new PropertyEvent(this, this.contextSupport.COMPONENT_PARENT_CHANGED, oldValue, parent);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getParent() {
        return this.parent;
    }

    addTo(space, component) {
        this.add(component);
    }

    add(comp) {
        if (comp === this) {
            throw new Error('Component ' + comp + " added himself!");
        }
        let parent = comp.getParent();
        if (parent != null) {
            parent.removeComponentOf(comp.getID());
        }

        comp.setIndicateInsert(this.getChildsIndicate());

        this.components.push(comp);
        var evt = new PropertyEvent(this, this.contextSupport.COMPONENT_ADDED, null, comp);
        this.contextSupport.getSupport(this).executEvent(evt);
        comp.setParent(this);
    }

    removeComponentAt(idx) {
        if (this.components.length === 0) {
            return null;
        }
        if (idx < 0 || idx >= this.components.length) {
            throw new Error(idx + " violates the boundaries of the component array!");
        }

        let removed = this.components.splice(idx, 1)[0];

        var evt = new PropertyEvent(this, this.contextSupport.COMPONENT_REMOVED, null, removed);
        this.contextSupport.getSupport(this).executEvent(evt);
        removed.setParent(null);
        removed.setIndicateInsert(null);
        return removed;
    }

    removeComponent(comp) {
        let parent = comp.getParent();
        if (parent === this) {
            this.removeComponentOf(comp.getID());
        }
    }

    removeComponentOf(id) {
        if (this.components.length === 0) {
            return false;
        }
        var idx = this.components.findIndex(i => i.getID() === id);

        return this.removeComponentAt(idx);
    }

    getComponents() {
        return this.components;
    }

    getComponentAt(idx) {
        if (this.components.length === 0) {
            return false;
        }
        return this.components[idx];
    }

    getIndexOf(id) {
        if (this.components.length === 0) {
            return -1;
        }
        var idx = this.components.findIndex(i => i.getID() === id);
        return idx;
    }

    getComponent(id) {
        let idx = this.getIndexOf(id);
        if (idx === -1) {
            return;
        }
        return this.components[idx];
    }

    getComponentCount() {
        return this.components.length;
    }

    setHierarchyManager(hierarchyManager) {
        var oldValue = this.hierarchyManager;
        this.hierarchyManager = hierarchyManager;
        var evt = new PropertyEvent(this, this.contextSupport.HIERARCHY_MANAGER_CHANGED, oldValue, hierarchyManager);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    setLayoutManager(layoutManager) {
        var oldValue = this.layoutManager;
        this.layoutManager = layoutManager;
        var evt = new PropertyEvent(this, this.contextSupport.LAYOUT_MANAGER_CHANGED, oldValue, layoutManager);
        this.contextSupport.getSupport(this).executEvent(evt);
    }

    getLayoutManager() {
        return this.layoutManager;
    }

    buildOf(environment) {
        let object = environment.getEnvironment();
        let childs = object.childs;

        if (childs != null) {

            let max = childs.length;

            for (var i = 0; i < max; i++) {
                let comp = childs[i];
                let component = environment.create(comp.component);
                let space = comp.space;
                delete comp.component;
                delete comp.space;

                environment.setEnvironment(comp);
                component.buildOf(environment);

                this.addTo(space, component);

                let evt = new ComponentEvent(environment, {parent: this}, 'COMPONENT_CREATE', component);
                environment.fireCreate(evt);
            }
        }
    }

    toEnvironment() {
        let env = {};
        env.component = this.constructor.name;
        env.space = this.getIndicateInsert();
        let max = this.components.length;
        if (max > 0) {
            env.childs = [];
        }
        for (var i = 0; i < max; i++) {
            let comonent = this.components[i];
            env.childs.push(comonent.toEnvironment());
        }
        return env;
    }

}