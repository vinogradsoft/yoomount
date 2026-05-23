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
        this.roleOverrides = new Map();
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

    getRoleOverride(role) {
        if (typeof role !== 'string' || role.length < 1) {
            return null;
        }
        return this.roleOverrides.get(role) || null;
    }

    setRoleOverride(role, selector) {
        let oldValue = this.roleOverrides.get(role) || null;
        if (typeof selector === 'string' && selector.length > 0) {
            this.roleOverrides.set(role, selector);
        } else {
            this.roleOverrides.delete(role);
        }
        let event = new PropertyEvent(this, 'ROLE_OVERRIDE_CHANGED', oldValue, selector);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    applyRoleOverrides(overrides) {
        if (overrides == null) {
            return;
        }
        if (typeof overrides !== 'object') {
            return;
        }
        let entries = Object.entries(overrides);
        for (let i = 0; i < entries.length; i++) {
            this.setRoleOverride(entries[i][0], entries[i][1]);
        }
    }

    getRoleOverridesEnvironment() {
        if (this.roleOverrides.size === 0) {
            return null;
        }
        let result = {};
        for (let [role, selector] of this.roleOverrides) {
            if (typeof selector === 'string' && selector.length > 0) {
                result[role] = selector;
            }
        }
        return Object.keys(result).length > 0 ? result : null;
    }

    getChildrenInRole(role) {
        if (typeof role !== 'string' || role.length < 1) {
            return [];
        }
        return this.components.filter(c => c.getRole() === role);
    }

    getChildComponents() {
        return this.components.slice();
    }

    getChildrenByType(type) {
        if (typeof type !== "function") {
            return [];
        }
        return this.components.filter((component) => component instanceof type);
    }

    getChildIndexInRole(child, role) {
        let children = this.getChildrenInRole(role);
        return children.indexOf(child);
    }

    getChildRoleName(child) {
        if (child == null || typeof child.getRole !== 'function') {
            return null;
        }
        return child.getRole();
    }

    getRoleTarget(role) {
        return this.ui.resolveRoleTarget(this, role);
    }

    setBus(bus) {
        super.setBus(bus);
        this.propagateBusToChildren(bus);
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

    addTo(role, component) {
        this.insertChild(component, role);
    }

    add(comp) {
        this.insertChild(comp, null);
    }

    insertChild(component, role = null, index = null) {
        let resolvedRole = this.ui.resolveRole(this, role);
        this.attachComponent(component, resolvedRole, index);
        return component;
    }

    attachComponent(component, role = null, index = null) {
        if (component === this) {
            throw new Error('Component ' + component + " added himself!");
        }
        let parent = component.getParent();
        if (parent != null) {
            parent.removeComponentOf(component.getId());
        }

        component.setRole(role);
        component.setBus(this.getBus());

        let insertIndex = this.resolveComponentInsertIndex(role, index);
        this.components.splice(insertIndex, 0, component);
        let event = new PropertyEvent(this, this.contextSupport.COMPONENT_ADDED, null, component);
        this.contextSupport.getSupport(this).executeEvent(event);
        component.setParent(this);
    }

    resolveComponentInsertIndex(role, index = null) {
        if (!Number.isInteger(index)) {
            return this.components.length;
        }

        let normalizedIndex = index < 0 ? 0 : index;
        let roleChildren = this.getChildrenInRole(role);
        if (roleChildren.length === 0) {
            return this.components.length;
        }

        if (normalizedIndex >= roleChildren.length) {
            let last = roleChildren[roleChildren.length - 1];
            let lastIndex = this.components.indexOf(last);
            return lastIndex === -1 ? this.components.length : lastIndex + 1;
        }

        let anchor = roleChildren[normalizedIndex];
        let anchorIndex = this.components.indexOf(anchor);
        return anchorIndex === -1 ? this.components.length : anchorIndex;
    }

    moveChildToRoleIndex(component, role = null, index = null) {
        if (component == null || typeof component.getParent !== "function" || component.getParent() !== this) {
            return false;
        }
        if (!Number.isInteger(index)) {
            return false;
        }

        let requestedRole = null;
        if (typeof role === "string" && role.length > 0) {
            requestedRole = role;
        } else if (typeof component.getRole === "function") {
            requestedRole = component.getRole();
        }
        let resolvedRole = this.ui.resolveRole(this, requestedRole);
        if (typeof resolvedRole !== "string" || resolvedRole.length < 1) {
            resolvedRole = null;
        }
        if (requestedRole != null && resolvedRole == null) {
            return false;
        }

        let componentRole = typeof component.getRole === "function" ? component.getRole() : null;
        if (componentRole !== resolvedRole) {
            return false;
        }

        let roleChildren = this.components.filter((current) => {
            return current != null
            && typeof current.getRole === "function"
            && current.getRole() === resolvedRole;
        });
        let sourceIndex = roleChildren.indexOf(component);
        if (sourceIndex === -1 || index < 0 || index >= roleChildren.length) {
            return false;
        }
        if (sourceIndex === index) {
            return true;
        }

        let orderedRoleChildren = roleChildren.slice();
        let moved = orderedRoleChildren.splice(sourceIndex, 1)[0];
        orderedRoleChildren.splice(index, 0, moved);

        let queue = orderedRoleChildren.slice();
        this.components = this.components.map((current) => {
            return current != null
            && typeof current.getRole === "function"
            && current.getRole() === resolvedRole
                ? queue.shift()
                : current;
        });

        let event = new PropertyEvent(this, this.contextSupport.COMPONENT_INDEX_CHANGED, {
            child: component,
            role: resolvedRole,
            index: sourceIndex
        }, {
            child: component,
            role: resolvedRole,
            index: index
        });
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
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
        removed.setRole(null);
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
        return this.components.findIndex(function(i) {
            return i.getId() === id;
        });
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
        super.buildFromEnvironment(environment);
        let object = environment.getDefinition();
        this.applyRoleOverrides(object.roleOverrides);
        let childConfigs = this.getChildConfigs(object);

        if (childConfigs != null) {
            let max = childConfigs.length;

            for (let i = 0; i < max; i++) {
                let childConfig = childConfigs[i];
                let componentType = childConfig.component;
                let role = childConfig.role;
                let componentConfig = Object.assign({}, childConfig);
                delete componentConfig.component;
                delete componentConfig.role;
                let component = environment.createComponent(componentType);

                if (typeof environment.withDefinition === "function") {
                    environment.withDefinition(componentConfig, () => {
                        component.buildFromEnvironment(environment);
                    });
                } else {
                    environment.setDefinition(componentConfig);
                    component.buildFromEnvironment(environment);
                }

                this.addTo(role, component);

                let event = new ComponentEvent(environment, {parent: this}, 'COMPONENT_CREATE', component);
                environment.notifyComponentCreated(event);
            }
        }
    }

    toConfig() {
        let env = {};
        env.component = this.getComponentConfigName();
        env.role = this.role;
        let runtime = this.getRuntimeContractEnvironment();
        if (runtime != null) {
            env.runtime = runtime;
        }
        let overrides = this.getRoleOverridesEnvironment();
        if (overrides != null) {
            env.roleOverrides = overrides;
        }
        let max = this.components.length;
        if (max > 0) {
            env.children = [];
        }
        for (let i = 0; i < max; i++) {
            let component = this.components[i];
            let componentEnv = component.toConfig();
            env.children.push(componentEnv);
        }
        return env;
    }

}
