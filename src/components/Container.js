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
        this.spaceSelector = null;
        this.slotSchema = this.createSlotSchema();
    }

    createSlotSchema() {
        return null;
    }

    getSlotSchema() {
        return this.slotSchema;
    }

    getSlotSelector(slotName) {
        return this.resolveSlot(slotName).selector;
    }

    setSpaceSelector(spaceSelector) {
        let oldValue = this.spaceSelector;
        this.spaceSelector = spaceSelector;
        let event = new PropertyEvent(this, 'CHILDS_INDICATE_CHANGED', oldValue, spaceSelector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getSpaceSelector() {
        if (this.spaceSelector === null) {
            return this.ui.getDefaultSpaceSelector(this);
        }
        return this.spaceSelector;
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
        let parent = this.getParent();
        if (parent === null) {
            return this;
        }
        return this.getParent().getTopAncestor();
    }

    insertToDocument() {
        this.setDocumentInserted(true);
        let event = new DocumentEvent(this, this.getParent(), this);
        this.fireInsertHtmlToDocument(event);
        this.insertChildsToDocument();
    }

    insertChildsToDocument() {
        for (let component of this.components) {// TODO: убедиться в правильности по моему это происходит в хаотичном порядке, а не в порядке очереди
            component.insertToDocument();
        }
    }

    removeFromDocument() {
        this.setDocumentInserted(false);
        let event = new DocumentEvent(this, this.getParent(), this);
        this.fireRemoveHtmlFromDocument(event);
        this.removeChildsFromDocument();
    }

    removeChildsFromDocument() {
        for (let component of this.components) {
            component.removeFromDocument();
        }
    }

    setParent(parent) {
        let oldValue = this.parent;
        this.parent = parent;
        let event = new PropertyEvent(this, this.contextSupport.COMPONENT_PARENT_CHANGED, oldValue, parent);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getParent() {
        return this.parent;
    }

    addTo(space, component) {
        let slot = this.resolveSlot(space);
        this.attachComponent(component, slot.selector, slot.name);
    }

    add(comp) {
        let slot = this.resolveSlot(null);
        this.attachComponent(comp, slot.selector, slot.name);
    }

    resolveSlot(space) {
        let slotSchema = this.getSlotSchema();
        if (slotSchema != null) {
            return slotSchema.resolve(space, this, this.constructor.name);
        }

        return {
            name: typeof space === 'string' && space.length > 0 ? space : null,
            selector: this.getSpaceSelector()
        };
    }

    serializeSlotSpace(spaceName, selector) {
        let slotSchema = this.getSlotSchema();
        if (slotSchema != null) {
            let slot = slotSchema.serialize(spaceName, selector, this);
            if (slot != null) {
                return slot;
            }
        }

        if (typeof spaceName === 'string' && spaceName.length > 0) {
            return spaceName;
        }

        return selector;
    }

    attachComponent(component, insertSpaceSelector, insertSpaceName = null) {
        if (component === this) {
            throw new Error('Component ' + component + " added himself!");
        }
        let parent = component.getParent();
        if (parent != null) {
            parent.removeComponentOf(component.getID());
        }

        if (typeof insertSpaceSelector !== 'undefined') {
            component.setInsertSpaceSelector(insertSpaceSelector);
        }
        component.setInsertSpaceName(insertSpaceName);

        this.components.push(component);
        let event = new PropertyEvent(this, this.contextSupport.COMPONENT_ADDED, null, component);
        this.contextSupport.getSupport(this).executeEvent(event);
        component.setParent(this);
    }

    removeComponentAt(idx) {
        if (this.components.length === 0) {
            return null;
        }
        if (idx < 0 || idx >= this.components.length) {
            throw new Error(idx + " violates the boundaries of the component array!");
        }

        let removed = this.components.splice(idx, 1)[0];

        let event = new PropertyEvent(this, this.contextSupport.COMPONENT_REMOVED, null, removed);
        this.contextSupport.getSupport(this).executeEvent(event);
        removed.setParent(null);
        removed.setInsertSpaceSelector(null);
        removed.setInsertSpaceName(null);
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
        let idx = this.components.findIndex(i => i.getID() === id);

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
        return this.components.findIndex(i => i.getID() === id);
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
        let oldValue = this.hierarchyManager;
        this.hierarchyManager = hierarchyManager;
        let event = new PropertyEvent(this, this.contextSupport.HIERARCHY_MANAGER_CHANGED, oldValue, hierarchyManager);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    setLayoutManager(layoutManager) {
        let oldValue = this.layoutManager;
        this.layoutManager = layoutManager;
        let event = new PropertyEvent(this, this.contextSupport.LAYOUT_MANAGER_CHANGED, oldValue, layoutManager);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getLayoutManager() {
        return this.layoutManager;
    }

    getChildConfigs(object) {
        if (Array.isArray(object.children)) {
            return object.children;
        }
        if (Array.isArray(object.childs)) {
            return object.childs;
        }
        return null;
    }

    buildFromEnvironment(environment) {
        let object = environment.getEnvironment();
        let childConfigs = this.getChildConfigs(object);

        if (childConfigs != null) {

            let max = childConfigs.length;

            for (let i = 0; i < max; i++) {
                let childConfig = childConfigs[i];
                let componentType = childConfig.component;
                let space = childConfig.space;
                let componentConfig = Object.assign({}, childConfig);
                delete componentConfig.component;
                delete componentConfig.space;
                let component = environment.create(componentType);

                environment.setEnvironment(componentConfig);
                component.buildFromEnvironment(environment);

                this.addTo(space, component);

                let event = new ComponentEvent(environment, {parent: this}, 'COMPONENT_CREATE', component);
                environment.fireCreate(event);
            }
        }
    }

    toConfig({legacy = false} = {}) {
        let env = {};
        let childKey = legacy ? 'childs' : 'children';
        env.component = this.constructor.name;
        env.space = this.serializeSlotSpace(this.getInsertSpaceName(), this.getInsertSpaceSelector());
        let max = this.components.length;
        if (max > 0) {
            env[childKey] = [];
        }
        for (let i = 0; i < max; i++) {
            let component = this.components[i];
            let componentEnv = component.toConfig({legacy: legacy});
            componentEnv.space = this.serializeSlotSpace(component.getInsertSpaceName(), componentEnv.space);
            env[childKey].push(componentEnv);
        }
        return env;
    }

}
