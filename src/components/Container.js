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
        this.slotOverrides = new Map();
    }

    createSlotSchema() {
        return null;
    }

    getSlotSchema() {
        return this.slotSchema;
    }

    setBus(bus) {
        super.setBus(bus);
        this.propagateBusToChildren(bus);
    }

    setDnDRuntime(dndRuntime) {
        let runtime = super.setDnDRuntime(dndRuntime);
        this.propagateDnDRuntimeToChildren(runtime);
        return runtime;
    }

    getSlotHostName() {
        if (typeof this.getName === 'function') {
            let name = this.getName();
            if (typeof name === 'string' && name.length > 0) {
                return name;
            }
        }

        if (typeof this.constructor.componentName === 'string' && this.constructor.componentName.length > 0) {
            return this.constructor.componentName;
        }

        if (typeof this.constructor.name === 'string' && this.constructor.name.length > 0) {
            return this.constructor.name;
        }

        return 'Container';
    }

    getSlotSelector(slotName) {
        return this.resolveSlot(slotName).selector;
    }

    setSlotSelector(slotName, selector) {
        throw new Error(this.getSlotHostName() + ' does not support slot overrides');
    }

    setSpaceSelector(spaceSelector) {
        let oldValue = this.spaceSelector;
        this.spaceSelector = spaceSelector;
        let event = new PropertyEvent(this, 'CHILD_SPACE_SELECTOR_CHANGED', oldValue, spaceSelector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getSpaceSelector() {
        if (this.spaceSelector === null) {
            return this.ui.getDefaultSpaceSelector(this);
        }
        return this.spaceSelector;
    }

    syncSlotOverride(slotName, selector) {
        let slotSchema = this.getSlotSchema();
        if (slotSchema == null) {
            return;
        }

        let normalizedName = slotSchema.assertSupported(slotName, this.getSlotHostName());
        if (typeof selector === 'string' && selector.length > 0) {
            this.slotOverrides.set(normalizedName, selector);
            return;
        }

        this.slotOverrides.delete(normalizedName);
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
        for (let component of this.components) {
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
            return slotSchema.resolve(space, this, this.getSlotHostName());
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

    propagateBusToChildren(bus) {
        if (!Array.isArray(this.components) || this.components.length < 1) {
            return;
        }

        for (let i = 0; i < this.components.length; i++) {
            let component = this.components[i];
            if (component != null && typeof component.setBus === "function") {
                component.setBus(bus);
            }
        }
    }

    propagateDnDRuntimeToChildren(dndRuntime) {
        if (!Array.isArray(this.components) || this.components.length < 1) {
            return;
        }

        for (let i = 0; i < this.components.length; i++) {
            let component = this.components[i];
            if (component != null && typeof component.setDnDRuntime === "function") {
                component.setDnDRuntime(dndRuntime);
            }
        }
    }

    applySlotOverrides(slots) {
        if (slots == null) {
            return;
        }

        if (typeof slots !== 'object') {
            throw new Error(this.getSlotHostName() + ' slot overrides must be an object');
        }

        let slotSchema = this.getSlotSchema();
        if (slotSchema == null) {
            throw new Error(this.getSlotHostName() + ' does not support slot overrides');
        }

        let entries = Object.entries(slots);
        let max = entries.length;
        for (let i = 0; i < max; i++) {
            let entry = entries[i];
            this.setSlotSelector(entry[0], entry[1]);
        }
    }

    getSlotOverridesEnvironment() {
        if (this.slotOverrides.size === 0) {
            return null;
        }

        let slots = {};
        for (let [name, selector] of this.slotOverrides.entries()) {
            if (typeof selector === 'string' && selector.length > 0) {
                slots[name] = selector;
            }
        }

        return Object.keys(slots).length > 0 ? slots : null;
    }

    attachComponent(component, insertSpaceSelector, insertSpaceName = null) {
        if (component === this) {
            throw new Error('Component ' + component + " added himself!");
        }
        let parent = component.getParent();
        if (parent != null) {
            parent.removeComponentOf(component.getId());
        }

        if (typeof insertSpaceSelector !== 'undefined') {
            component.setInsertSpaceSelector(insertSpaceSelector);
        }
        component.setInsertSpaceName(insertSpaceName);
        component.setBus(this.getBus());
        component.setDnDRuntime(this.getDnDRuntime());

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
        removed.setBus(null);
        removed.setDnDRuntime(null);
        return removed;
    }

    removeComponent(comp) {
        let parent = comp.getParent();
        if (parent === this) {
            this.removeComponentOf(comp.getId());
        }
    }

    removeComponentOf(id) {
        if (this.components.length === 0) {
            return false;
        }
        let idx = this.components.findIndex(i => i.getId() === id);
        if (idx === -1) {
            return false;
        }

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
        return this.components.findIndex(i => i.getId() === id);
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
        return Array.isArray(object.children) ? object.children : null;
    }

    buildFromEnvironment(environment) {
        let object = environment.getDefinition();
        this.applySlotOverrides(object.slots);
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
                let component = environment.createComponent(componentType);

                environment.setDefinition(componentConfig);
                component.buildFromEnvironment(environment);

                this.addTo(space, component);

                let event = new ComponentEvent(environment, {parent: this}, 'COMPONENT_CREATE', component);
                environment.notifyComponentCreated(event);
            }
        }
    }

    toConfig() {
        let env = {};
        env.component = this.constructor.name;
        env.space = this.serializeSlotSpace(this.getInsertSpaceName(), this.getInsertSpaceSelector());
        let slots = this.getSlotOverridesEnvironment();
        if (slots != null) {
            env.slots = slots;
        }
        let max = this.components.length;
        if (max > 0) {
            env.children = [];
        }
        for (let i = 0; i < max; i++) {
            let component = this.components[i];
            let componentEnv = component.toConfig();
            componentEnv.space = this.serializeSlotSpace(component.getInsertSpaceName(), componentEnv.space);
            env.children.push(componentEnv);
        }
        return env;
    }

}
