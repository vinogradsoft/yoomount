import Component from "./Component";
import PropertyEvent from "./event/PropertyEvent";
import ComponentEvent from "./event/ComponentEvent";
import {normalizePluginRuntimeTarget} from "../bus/PluginRuntimeTarget";
import {
    cloneDndCapabilities,
    createDndDropZoneCapability
} from "../dnd/DnDCapabilityDescriptor";

function resolveComponentInsertIndex(container, role, index = null) {
    if (!Number.isInteger(index)) {
        return container.components.length;
    }

    let normalizedIndex = index < 0 ? 0 : index;
    let roleChildren = container.getChildrenInRole(role);
    if (roleChildren.length === 0) {
        return container.components.length;
    }

    if (normalizedIndex >= roleChildren.length) {
        let last = roleChildren[roleChildren.length - 1];
        let lastIndex = container.components.indexOf(last);
        return lastIndex === -1 ? container.components.length : lastIndex + 1;
    }

    let anchor = roleChildren[normalizedIndex];
    let anchorIndex = container.components.indexOf(anchor);
    return anchorIndex === -1 ? container.components.length : anchorIndex;
}

function attachComponent(container, component, role = null, index = null) {
    if (component === container) {
        throw new Error('Component ' + component + " added himself!");
    }
    let parent = component.getParent();
    if (parent != null) {
        if (typeof component.setDomReparenting === "function") {
            component.setDomReparenting(true);
        }
        try {
            parent.removeComponent(component);
        } finally {
            if (typeof component.setDomReparenting === "function") {
                component.setDomReparenting(false);
            }
        }
    }

    component.setRole(role);
    component.setBus(container.getBus());

    let insertIndex = resolveComponentInsertIndex(container, role, index);
    container.components.splice(insertIndex, 0, component);
    let event = new PropertyEvent(container, container.contextSupport.COMPONENT_ADDED, null, component);
    container.contextSupport.getSupport(container).executeEvent(event);
    component.setParent(container);
}

function createChildRuntimeTargetMatchDescriptor(container, component) {
    let role = component != null && typeof component.getRole === "function"
        ? component.getRole()
        : null;
    return {
        name: component != null && typeof component.getName === "function" ? component.getName() : null,
        component: component != null && component.constructor != null ? component.constructor.name : null,
        configName: component != null && typeof component.getComponentConfigName === "function"
            ? component.getComponentConfigName()
            : null,
        role: role,
        roleIndex: typeof container.getChildIndexInRole === "function"
            ? container.getChildIndexInRole(component, role)
            : -1,
        runtimeTarget: component != null && typeof component.createRuntimeTarget === "function"
            ? component.createRuntimeTarget()
            : null
    };
}

export default class Container extends Component {

    constructor() {
        super();
        this.components = [];
        this.hierarchyManager;
        this.roleOverrides = new Map();
        this.dropZonePrograms = new Map();
    }

    getDropZoneProgram(name) {
        if (typeof name !== "string" || name.length < 1) {
            return null;
        }
        return this.dropZonePrograms.get(name) || null;
    }

    getDropZoneProgramNames() {
        return Array.from(this.dropZonePrograms.keys()).sort();
    }

    setDropZoneProgram(name, dropZoneProgram) {
        if (typeof name !== "string" || name.length < 1) {
            return false;
        }

        let oldProgram = this.getDropZoneProgram(name);
        let normalized = dropZoneProgram == null ? null : dropZoneProgram;
        if (oldProgram === normalized) {
            return false;
        }

        if (normalized == null) {
            this.dropZonePrograms.delete(name);
        } else {
            this.dropZonePrograms.set(name, normalized);
        }

        let oldValue = {};
        oldValue[name] = oldProgram;
        let newValue = {};
        newValue[name] = normalized;
        let event = oldProgram == null
            ? new PropertyEvent(this, 'COMPONENT_DROPZONE_PROGRAM_ADDED', null, newValue)
            : new PropertyEvent(this, 'COMPONENT_DROPZONE_PROGRAM_CHANGED', oldValue, newValue);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getDndCapabilityDeclarations() {
        let capabilities = super.getDndCapabilityDeclarations();
        let names = this.getDropZoneProgramNames();
        for (let i = 0; i < names.length; i++) {
            capabilities.push(createDndDropZoneCapability(names[i], this.getDropZoneProgram(names[i])));
        }
        return cloneDndCapabilities(capabilities);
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

    getChildInRole(role, index = 0) {
        if (!Number.isInteger(index) || index < 0) {
            return null;
        }
        let children = this.getChildrenInRole(role);
        return index < children.length ? children[index] : null;
    }

    hasChildrenInRole(role) {
        return this.getChildInRole(role) != null;
    }

    getChildComponents() {
        return this.components.slice();
    }

    getChildrenByRuntimeTarget(target = null, role = null) {
        let children = typeof role === "string" && role.length > 0
            ? this.getChildrenInRole(role)
            : this.getChildComponents();
        return children.filter((component) => {
            return component != null
                && typeof component.matchesRuntimeTarget === "function"
                && component.matchesRuntimeTarget(target);
        });
    }

    getChildByRuntimeTarget(target = null, role = null) {
        let children = this.getChildrenByRuntimeTarget(target, role);
        return children.length === 1 ? children[0] : null;
    }

    hasChildRuntimeTarget(target = null, role = null) {
        return this.getChildrenByRuntimeTarget(target, role).length > 0;
    }

    describeChildRuntimeTarget(target = null, role = null) {
        let normalizedTarget;
        try {
            normalizedTarget = normalizePluginRuntimeTarget(target);
        } catch (error) {
            return {
                status: "invalid",
                target: null,
                role: typeof role === "string" && role.length > 0 ? role : null,
                matchCount: 0,
                matches: [],
                error: error != null ? error.message : null
            };
        }

        if (normalizedTarget == null) {
            return {
                status: "invalid",
                target: null,
                role: typeof role === "string" && role.length > 0 ? role : null,
                matchCount: 0,
                matches: []
            };
        }

        let matches = this.getChildrenByRuntimeTarget(normalizedTarget, role);
        let status = "missing";
        if (matches.length === 1) {
            status = "matched";
        } else if (matches.length > 1) {
            status = "ambiguous";
        }

        return {
            status: status,
            target: normalizedTarget,
            role: typeof role === "string" && role.length > 0 ? role : null,
            matchCount: matches.length,
            matches: matches.map((component) => createChildRuntimeTargetMatchDescriptor(this, component))
        };
    }

    getChildIndexInRole(child, role) {
        let children = this.getChildrenInRole(role);
        return children.indexOf(child);
    }

    setBus(bus) {
        super.setBus(bus);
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

    transform(initiator) {
        if (this.components.length > 0) {
            this.hierarchyManager.buildHierarchy(this.components, initiator);
        }
        this.ui.transform(this);
    }

    insertToDocument() {
        let changed = super.insertToDocument();
        for (let component of this.components) {
            changed = component.insertToDocument() === true || changed;
        }
        return changed;
    }

    refreshUiAvailability() {
        let changed = super.refreshUiAvailability();
        if (changed) {
            for (let child of this.getChildComponents()) {
                child.refreshUiAvailability();
            }
        }
        return changed;
    }

    removeFromDocument() {
        let changed = super.removeFromDocument();
        for (let component of this.components) {
            changed = component.removeFromDocument() === true || changed;
        }
        return changed;
    }

    addTo(role, component) {
        this.insertChild(component, role);
    }

    add(comp) {
        this.insertChild(comp, null);
    }

    insertChild(component, role = null, index = null) {
        let resolvedRole = this.ui.resolveRole(this, role);
        attachComponent(this, component, resolvedRole, index);
        return component;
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

    transferChildToRoleIndex(component, role = null, index = null) {
        if (component == null
            || typeof component.getParent !== "function"
            || component.getParent() !== this
            || !Number.isInteger(index)) {
            return false;
        }

        let requestedRole = typeof role === "string" && role.length > 0
            ? role
            : typeof component.getRole === "function" ? component.getRole() : null;
        let resolvedRole = this.ui.resolveRole(this, requestedRole);
        if (typeof resolvedRole !== "string" || resolvedRole.length < 1) {
            resolvedRole = null;
        }
        if (requestedRole != null && resolvedRole == null) {
            return false;
        }

        let currentRole = typeof component.getRole === "function" ? component.getRole() : null;
        if (currentRole === resolvedRole) {
            return this.moveChildToRoleIndex(component, resolvedRole, index);
        }

        let sourceComponentIndex = this.components.indexOf(component);
        if (sourceComponentIndex === -1) {
            return false;
        }

        let oldRoleChildren = this.getChildrenInRole(currentRole);
        let oldRoleIndex = oldRoleChildren.indexOf(component);
        let targetRoleChildren = this.getChildrenInRole(resolvedRole);
        if (index < 0 || index > targetRoleChildren.length) {
            return false;
        }

        let oldRole = currentRole;
        let moved = this.components.splice(sourceComponentIndex, 1)[0];
        moved.setRole(resolvedRole);

        let targetInsertIndex = resolveComponentInsertIndex(this, resolvedRole, index);
        if (targetInsertIndex < 0 || targetInsertIndex > this.components.length) {
            moved.setRole(oldRole);
            this.components.splice(sourceComponentIndex, 0, moved);
            return false;
        }

        this.components.splice(targetInsertIndex, 0, moved);
        let event = new PropertyEvent(this, this.contextSupport.COMPONENT_INDEX_CHANGED, {
            child: component,
            role: oldRole,
            index: oldRoleIndex
        }, {
            child: component,
            role: resolvedRole,
            index: index
        });
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    moveChildToContainerRoleIndex(component, targetContainer, role = null, index = null) {
        if (!(targetContainer instanceof Container)
            || targetContainer === this
            || component == null
            || typeof component.getParent !== "function"
            || component.getParent() !== this
            || !Number.isInteger(index)) {
            return false;
        }

        let sourceComponentIndex = this.components.indexOf(component);
        if (sourceComponentIndex === -1) {
            return false;
        }

        let requestedRole = typeof role === "string" && role.length > 0
            ? role
            : component.getRole();
        let resolvedRole = targetContainer.ui.resolveRole(targetContainer, requestedRole);
        if (typeof resolvedRole !== "string" || resolvedRole.length < 1) {
            resolvedRole = null;
        }
        if (requestedRole != null && resolvedRole == null) {
            return false;
        }

        let targetRoleChildren = targetContainer.getChildrenInRole(resolvedRole);
        if (index < 0 || index > targetRoleChildren.length) {
            return false;
        }

        let oldRole = component.getRole();
        let oldBus = component.getBus();
        let currentHtml = typeof component.getHtml === "function" ? component.getHtml() : null;
        let moved = this.components.splice(sourceComponentIndex, 1)[0];
        if (currentHtml != null) {
            moved.html = currentHtml;
        }
        moved.setParent(null);
        moved.setRole(null);
        moved.setBus(null);

        let targetInsertIndex = resolveComponentInsertIndex(targetContainer, resolvedRole, index);
        if (targetInsertIndex < 0 || targetInsertIndex > targetContainer.components.length) {
            this.components.splice(sourceComponentIndex, 0, moved);
            moved.setRole(oldRole);
            moved.setBus(oldBus);
            moved.setParent(this);
            return false;
        }

        moved.setRole(resolvedRole);
        moved.setBus(targetContainer.getBus());
        targetContainer.components.splice(targetInsertIndex, 0, moved);
        moved.setParent(targetContainer);
        return true;
    }

    removeComponent(comp) {
        if (comp == null || typeof comp.getParent !== "function" || comp.getParent() !== this) {
            return false;
        }

        let idx = this.components.indexOf(comp);
        if (idx === -1) {
            return false;
        }

        let removed = this.components.splice(idx, 1)[0];

        let event = new PropertyEvent(this, this.contextSupport.COMPONENT_REMOVED, null, removed);
        this.contextSupport.getSupport(this).executeEvent(event);
        removed.setParent(null);
        removed.setRole(null);
        removed.setBus(null);
        return removed;
    }

    setHierarchyManager(hierarchyManager) {
        let oldValue = this.hierarchyManager;
        this.hierarchyManager = hierarchyManager;
        let event = new PropertyEvent(this, this.contextSupport.HIERARCHY_MANAGER_CHANGED, oldValue, hierarchyManager);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment.getDefinition();
        this.applyRoleOverrides(object.roleOverrides);
        let childConfigs = Array.isArray(object.children) ? object.children : null;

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
