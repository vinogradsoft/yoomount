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
        this.dropZonePrograms = [];
    }

    getDropZoneProgram(name) {
        return this.dropZonePrograms[name] ?? null;
    }

    setDropZoneProgram(name, dropZoneProgram) {
        if (this.dropZonePrograms.hasOwnProperty(name)) {
            let oldValue = [];
            oldValue[name] = this.dropZonePrograms[name];
            this.dropZonePrograms[name] = dropZoneProgram;

            let newValue = [];
            newValue[name] = dropZoneProgram;
            let event = new PropertyEvent(this, 'COMPONENT_DROPZONE_PROGRAM_CHANGED', oldValue, newValue);
            this.contextSupport.getSupport(this).executeEvent(event);
            return;
        }

        this.dropZonePrograms[name] = dropZoneProgram;
        let newValue = [];
        newValue[name] = dropZoneProgram;

        let event = new PropertyEvent(this, 'COMPONENT_DROPZONE_PROGRAM_ADDED', null, newValue);
        this.contextSupport.getSupport(this).executeEvent(event);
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
        this.insertChild(component, space);
    }

    add(comp) {
        this.insertChild(comp, null);
    }

    insertChild(component, space = null, index = null) {
        let slot = this.resolveSlot(space);
        this.attachComponent(component, slot.selector, slot.name, index);
        return component;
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

    attachComponent(component, insertSpaceSelector, insertSpaceName = null, index = null) {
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

        let insertIndex = this.resolveComponentInsertIndex(insertSpaceName, index, insertSpaceSelector);
        this.components.splice(insertIndex, 0, component);
        let event = new PropertyEvent(this, this.contextSupport.COMPONENT_ADDED, null, component);
        this.contextSupport.getSupport(this).executeEvent(event);
        component.setParent(this);
    }

    resolveComponentInsertIndex(insertSpaceName, index = null, insertSpaceSelector = null) {
        if (!Number.isInteger(index)) {
            return this.components.length;
        }

        let normalizedIndex = index < 0 ? 0 : index;
        let slotChildren = this.getChildrenForInsertTarget(insertSpaceName, insertSpaceSelector);
        if (slotChildren.length === 0) {
            return this.components.length;
        }

        if (normalizedIndex >= slotChildren.length) {
            let last = slotChildren[slotChildren.length - 1];
            let lastIndex = this.components.indexOf(last);
            return lastIndex === -1 ? this.components.length : lastIndex + 1;
        }

        let anchor = slotChildren[normalizedIndex];
        let anchorIndex = this.components.indexOf(anchor);
        return anchorIndex === -1 ? this.components.length : anchorIndex;
    }

    getChildrenForInsertTarget(insertSpaceName = null, insertSpaceSelector = null) {
        let slotChildren = [];

        try {
            slotChildren = this.getChildrenInSlot(insertSpaceName);
        } catch (error) {
            slotChildren = [];
        }

        if (slotChildren.length > 0) {
            return slotChildren;
        }

        if (typeof insertSpaceSelector !== "string" || insertSpaceSelector.length < 1) {
            return slotChildren;
        }

        return this.components.filter((component) => {
            return component != null
                && typeof component.getInsertSpaceSelector === "function"
                && component.getInsertSpaceSelector() === insertSpaceSelector;
        });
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

    /**
     * TODO: [data-ym-role= как то убрать хотя-бы в UI чтобы тут конкретикой не отсвечивал
     * @param roleName
     * @returns {*[]}
     */
    getChildrenBy(roleName) {
        if (typeof roleName !== "string" || roleName.length < 1) {
            return [];
        }

        let selector = `[data-ym-role="${roleName}"]`;

        return this.components.filter((component) => {
            if (component == null || typeof component.getInsertSpaceSelector !== "function") {
                return false;
            }

            if (component.getInsertSpaceSelector() === selector) {
                return true;
            }

            let spaceName = typeof component.getInsertSpaceName === "function"
                ? component.getInsertSpaceName()
                : null;

            if (spaceName == null || typeof this.getSlotSelector !== "function") {
                return false;
            }

            try {
                return this.getSlotSelector(spaceName) === selector;
            } catch (error) {
                return false;
            }
        });
    }

    getRoleElementBy(roleName) {
        if (typeof roleName !== "string" || roleName.length < 1) {
            return null;
        }

        let html = this.getHtml();
        let root = html != null && typeof html.get === "function"
            ? html.get()
            : html;

        if (!(root instanceof Element)) {
            return null;
        }

        let selector = `[data-ym-role="${roleName}"]`;

        if (typeof root.matches === "function" && root.matches(selector)) {
            return root;
        }

        return root.querySelector(selector);
    }

    getSlotNameByRole(roleName) {
        if (typeof roleName !== "string" || roleName.length < 1) {
            return null;
        }

        let slotSchema = this.getSlotSchema();
        if (slotSchema == null) {
            return null;
        }

        let selector = `[data-ym-role="${roleName}"]`;
        let slotNames = slotSchema.getNames();

        for (let i = 0; i < slotNames.length; i++) {
            let slotName = slotNames[i];
            try {
                if (this.getSlotSelector(slotName) === selector) {
                    return slotName;
                }
            } catch (error) {
            }
        }

        return null;
    }

    insertChildByRole(child, roleName, index) {
        let slotName = this.getSlotNameByRole(roleName);

        if (slotName != null) {
            return this.insertChild(child, slotName, index);
        }
        return this.attachComponent(child, `[data-ym-role="${roleName}"]`, null, index);
    }

    getChildIndexByRole(componentOrId, roleName) {
        let id = typeof componentOrId === "string"
            ? componentOrId
            : componentOrId != null && typeof componentOrId.getId === "function"
                ? componentOrId.getId()
                : null;

        if (id == null || typeof roleName !== "string" || roleName.length < 1) {
            return -1;
        }

        let children = this.getChildrenBy(roleName);
        return children.findIndex((component) => component.getId() === id);
    }

    getRoleNameBy(componentOrId) {
        let component = typeof componentOrId === "string"
            ? this.getComponent(componentOrId)
            : componentOrId;

        if (component == null) {
            return null;
        }

        let selector = null;

        if (typeof component.getInsertSpaceSelector === "function") {
            selector = component.getInsertSpaceSelector();
        }

        if ((typeof selector !== "string" || selector.length < 1)
            && typeof component.getInsertSpaceName === "function"
            && typeof this.getSlotSelector === "function") {
            let spaceName = component.getInsertSpaceName();
            if (spaceName != null) {
                try {
                    selector = this.getSlotSelector(spaceName);
                } catch (error) {
                    selector = null;
                }
            }
        }

        if (typeof selector !== "string") {
            return null;
        }

        let match = selector.match(/\[data-ym-role="([^"]+)"\]/);
        return match != null ? match[1] : null;
    }

    getChildrenInSlot(space = null) {
        let slot = this.resolveSlot(space);
        return this.components.filter((component) => component.getInsertSpaceName() === slot.name);
    }

    getChildIndexInSlot(componentOrId, space = null) {
        let id = typeof componentOrId === 'string'
            ? componentOrId
            : componentOrId != null && typeof componentOrId.getId === 'function'
                ? componentOrId.getId()
                : null;
        if (id == null) {
            return -1;
        }

        let children = this.getChildrenInSlot(space);
        return children.findIndex((component) => component.getId() === id);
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
