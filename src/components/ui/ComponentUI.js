import HierarchyManager from "../HierarchyManager";
import $ from "../../utils/DOMUtils.js";
import {cloneTemplateElement} from "./TemplateSupport";
import {getTemplateRoleSelector, validateRoleTemplate} from "./RoleTemplate";
import ThemeManager from "./ThemeManager";
import {bindComponentScope, releaseScope, scopeOf} from "./EditorScope";
import DragEngine from "../../dnd/DragEngine";

var documentHandler = null;
var componentHandler = null;
// A removed subtree can be reused. Remember its markup without keeping the old editor or theme subscribed.
const detachedTemplates = new WeakMap();

function cloneHtmlForStorage(html) {
    if (html == null) {
        return null;
    }
    if (typeof html.clone === "function") {
        return html.clone();
    }
    if (html instanceof Element) {
        return $(html.cloneNode(true));
    }
    return html.nodeType === 1 && typeof html.cloneNode === "function"
        ? $(html.cloneNode(true))
        : null;
}

function resolveHtmlElement(html) {
    if (html == null) {
        return null;
    }
    if (typeof html.get === "function") {
        let element = html.get();
        return element instanceof Element ? element : null;
    }
    return html instanceof Element ? html : null;
}

function componentRequestsDomPreservation(component, visited = new Set()) {
    if (component == null || typeof component !== "object" || visited.has(component)) {
        return false;
    }
    visited.add(component);

    if (typeof component.shouldPreserveDomOnReparent === "function" &&
        component.shouldPreserveDomOnReparent() === true) {
        return true;
    }

    let children = typeof component.getChildComponents === "function"
        ? component.getChildComponents()
        : [];
    for (let i = 0; i < children.length; i++) {
        if (componentRequestsDomPreservation(children[i], visited)) {
            return true;
        }
    }
    return false;
}

function shouldPreserveDomForReparent(component) {
    return component != null &&
        typeof component.isDomReparenting === "function" &&
        component.isDomReparenting() === true &&
        componentRequestsDomPreservation(component);
}

function detachHtmlForReparent(component, html) {
    let element = resolveHtmlElement(html);
    if (!(element instanceof Element)) {
        return false;
    }

    component.html = $(element);
    if (element.parentNode != null) {
        element.parentNode.removeChild(element);
    }
    return true;
}

export default class ComponentUI {

    constructor() {
        if (documentHandler == null) {
            documentHandler = new DocumentHandler();
        }
        this.handler = documentHandler;

        if (componentHandler == null) {
            componentHandler = new ComponentHandler();
        }
        this.compHandler = componentHandler;
        this.hierarchyManager = this.createHierarchyManager();
        this.dragEngine = DragEngine.getInstance();
    }

    createHierarchyManager() {
        return new HierarchyManager();
    }

    createId() {
        return btoa(Math.random()).substring(0, 12);
    }

    // --- RoleTemplate resolution ---

    getBuiltinRoleTemplate() {
        return null;
    }

    getComponentTypeName(component) {
        if (component != null && typeof component.getName === 'function') {
            return component.getName();
        }
        return null;
    }

    getRoleTemplate(component) {
        if (component != null && component.roleTemplate != null) {
            return component.roleTemplate;
        }
        let typeName = this.getComponentTypeName(component);
        let themeTemplate = this.getThemeManager(component).getTemplate(typeName);
        if (themeTemplate != null) {
            return themeTemplate;
        }
        return this.getBuiltinRoleTemplate();
    }

    // --- Role resolution (generic, read from RoleTemplate) ---

    resolveRole(component, role) {
        if (typeof role === 'string' && role.length > 0) {
            return role;
        }
        return this.getDefaultRole(component);
    }

    getDefaultRole(component) {
        let tpl = this.getRoleTemplate(component);
        return tpl != null ? tpl.defaultRole : null;
    }

    getRoleSelector(component, role) {
        if (component != null && typeof component.getRoleOverride === 'function') {
            let override = component.getRoleOverride(role);
            if (override !== null) {
                return override;
            }
        }
        return this.getDefaultRoleSelector(component, role);
    }

    getDefaultRoleSelector(component, role) {
        let tpl = this.getRoleTemplate(component);
        return getTemplateRoleSelector(tpl, role);
    }

    resolveRoleTarget(component, role) {
        let selector = this.getRoleSelector(component, role);
        let el = this.resolveElement(component);
        if (el == null) {
            return null;
        }
        if (selector == null || selector === '') {
            return el;
        }
        return el.querySelector(selector);
    }

    resolveInsertTarget(component, {role = null, selector = null} = {}) {
        let targetSelector = selector;
        if (targetSelector == null) {
            targetSelector = this.getRoleSelector(component, role);
        }

        if (component.isDocumentInserted()) {
            let parentEl = $("#" + component.getId());
            if (targetSelector) {
                parentEl = parentEl.find(targetSelector);
            }
            return parentEl;
        }

        if (component.getTopAncestor() === component) {
            if (!component.html) {
                return null;
            }

            if (targetSelector === '' || targetSelector == null) {
                return $(component.html);
            }

            return $(component.html).find(targetSelector);
        }

        let ancestor = component.getTopAncestor();
        if (!ancestor.html) {
            return null;
        }

        let target = $(ancestor.html).find("#" + component.getId());
        if (targetSelector) {
            target = target.find(targetSelector);
        }
        return target;
    }

    insertNode(component, node, {index = null, role = null, selector = null, excludeElements = null} = {}) {
        if (!(node instanceof Element)) {
            return null;
        }

        let target = this.resolveInsertTarget(component, {role, selector});
        let targetElement = target != null && typeof target.get === "function"
            ? target.get()
            : target instanceof Element
                ? target
                : null;

        if (!(targetElement instanceof Element)) {
            return null;
        }

        let excluded = Array.isArray(excludeElements)
            ? excludeElements.filter((element) => element instanceof Element)
            : [];
        let children = Array.from(targetElement.children).filter((child) => child !== node && excluded.indexOf(child) === -1);
        if (Number.isInteger(index) && index >= 0 && index < children.length) {
            targetElement.insertBefore(node, children[index]);
        } else {
            targetElement.appendChild(node);
        }

        return node;
    }

    insertGhost(component, node, role, index) {
        let targetRole = role || this.getDefaultRole(component);
        let selector = this.getRoleSelector(component, targetRole);
        let html = component.getHtml().get();
        let element = selector ? html.querySelector(selector) : html;
        let children = Array.from(element.children).filter((child) => child !== node);
        if (Number.isInteger(index) && index >= 0 && index < children.length) {
            element.insertBefore(node, children[index]);
        } else {
            element.appendChild(node);
        }
    }

    insertElement(roleElement, ghost, index) {
        let elements = Array.from(roleElement.children);
        if (Number.isInteger(index) && index >= 0 && index < elements.length) {
            roleElement.insertBefore(ghost, elements[index]);
        } else {
            roleElement.appendChild(ghost);
        }
    }

    insertChild(component, child) {
        let role = child.getRole();
        let childHtml = child.getHtml();
        let childWasDocumentInserted = child.isDocumentInserted();

        let parentEl = this.resolveInsertTarget(component, {role});
        if (component.isDocumentInserted()) {
            if (parentEl && childHtml) {
                parentEl.append(childHtml);
            }
            child.insertToDocument();
            if (childWasDocumentInserted) {
                this.registerDndSubtree(child);
            }
            return;
        }

        if (component.getTopAncestor() === component) {
            if (component.html && childHtml) {
                let container = this.resolveInsertTarget(component, {role});
                if (container) {
                    container.append(childHtml);
                    this.registerDndSubtree(child);
                }
            }
            return;
        }

        if (parentEl && childHtml) {
            parentEl.append(childHtml);
            this.registerDndSubtree(child);
        }
    }

    removeChild(component, child) {
        let childHtml = child.getHtml();
        this.unregisterDndSubtree(child);
        let preserveDom = shouldPreserveDomForReparent(child);

        if (component.isDocumentInserted()) {
            if (preserveDom && detachHtmlForReparent(child, childHtml)) {
                return;
            }
            let hChild = cloneHtmlForStorage(childHtml);
            let el = $("#" + child.getId());
            if (el) {
                el.remove();
            }
            child.html = hChild;
            child.removeFromDocument();
            return;
        }

        if (component.getTopAncestor() === component) {
            if (preserveDom && detachHtmlForReparent(child, childHtml)) {
                return;
            }
            let hChild = cloneHtmlForStorage(childHtml);
            if (component.html) {
                let el = $(component.html).find('#' + child.getId());
                if (el) {
                    el.remove();
                }
            }
            child.html = hChild;
            return;
        }

        if (preserveDom && detachHtmlForReparent(child, childHtml)) {
            return;
        }
        let hChild = cloneHtmlForStorage(childHtml);
        let ancestor = component.getTopAncestor();
        if (ancestor.html) {
            let el = $(ancestor.html).find('#' + child.getId());
            if (el) {
                el.remove();
            }
        }
        child.html = hChild;
    }

    unregisterDndSubtree(component) {
        if (component == null) {
            return;
        }

        let ui = component != null && typeof component.getUI === "function" ? component.getUI() : this;
        if (ui != null && typeof ui.uninstallDndRuntime === "function") {
            ui.uninstallDndRuntime(component);
        } else {
            this.getDragEngine(component).unregisterFrame(component);
            this.getDragEngine(component).unregister(component);
        }

        let children = this.getChildComponents(component);

        for (let i = 0; i < children.length; i++) {
            this.unregisterDndSubtree(children[i]);
        }
    }

    registerDndSubtree(component) {
        if (component == null) {
            return;
        }

        let ui = component != null && typeof component.getUI === "function" ? component.getUI() : this;
        if (ui != null && typeof ui.installDndRuntime === "function") {
            ui.installDndRuntime(component);
        } else {
            this.getDragEngine(component).detectAndInstall(component);
        }

        let children = this.getChildComponents(component);

        for (let i = 0; i < children.length; i++) {
            this.registerDndSubtree(children[i]);
        }
    }

    // --- DOM service methods (no events, no component tree changes) ---

    unmountFromDom(component) {
        let el = this.resolveElement(component);
        if (el == null) {
            return false;
        }
        component.html = $(el);
        if (el.parentNode == null) {
            return false;
        }
        el.parentNode.removeChild(el);
        return true;
    }

    mountToDom(component, role, index) {
        let parent = component.getParent();
        if (parent == null) {
            return false;
        }
        let target = parent.getUI().resolveRoleTarget(parent, role);
        if (target == null) {
            return false;
        }
        let el = this.resolveElement(component);
        if (el == null) {
            return false;
        }
        let children = Array.from(target.children);
        if (Number.isInteger(index) && index >= 0 && index < children.length) {
            target.insertBefore(el, children[index]);
        } else {
            target.appendChild(el);
        }
        return true;
    }

    isDomMounted(component) {
        let el = this.resolveElement(component);
        return el != null && el.parentNode != null;
    }

    // --- DOM listener lifecycle (subclasses override) ---

    installDomListeners(component) {
    }

    uninstallDomListeners(component) {
    }

    installDndRuntime(component) {
        return this.getDragEngine(component).detectAndInstall(component);
    }

    uninstallDndRuntime(component) {
        this.getDragEngine(component).unregisterFrame(component);
        this.getDragEngine(component).unregister(component);
    }

    htmlInserted(component) {
        this.installDndRuntime(component);
        this.installDomListeners(component);
    }

    htmlRemoved(component) {
        this.uninstallDndRuntime(component);
        this.uninstallDomListeners(component);
    }

    // --- Template rebuild lifecycle ---

    rebuildHtml(component) {
        let oldElement = this.resolveElement(component);
        if (typeof component.html === "undefined" && oldElement == null) {
            return;
        }

        let wasInserted = component.isDocumentInserted();
        let oldHtml = component.html;
        let oldParent = oldElement instanceof Element ? oldElement.parentNode : null;
        let oldNextSibling = oldElement instanceof Element ? oldElement.nextSibling : null;
        let childEntries = [];
        let dndRuntimeSuspended = false;
        let domListenersSuspended = false;

        try {
            childEntries = this.collectChildrenForRebuild(component);
            this.createHtml(component);
            this.validateRebuildChildTargets(component, childEntries);

            if (wasInserted) {
                this.uninstallDomListeners(component);
                domListenersSuspended = true;
            }
            this.uninstallDndRuntime(component);
            dndRuntimeSuspended = true;

            this.detachRebuildChildren(childEntries);

            this.replaceRebuildRoot(component, oldElement, oldHtml);

            this.reattachChildrenAfterRebuild(component, childEntries);
            this.installDndRuntime(component);

            if (wasInserted) {
                this.installDomListeners(component);
            }

            component.transform(component);
            this.syncVisibility(component);
        } catch (error) {
            this.restoreFailedRebuild(component, {
                wasInserted: wasInserted,
                oldElement: oldElement,
                oldParent: oldParent,
                oldNextSibling: oldNextSibling,
                oldHtml: oldHtml,
                childEntries: childEntries,
                dndRuntimeSuspended: dndRuntimeSuspended,
                domListenersSuspended: domListenersSuspended
            });
            throw error;
        }
    }

    detachChildrenForRebuild(component) {
        let entries = this.collectChildrenForRebuild(component);
        this.detachRebuildChildren(entries);
        return entries;
    }

    collectChildrenForRebuild(component) {
        let entries = [];
        let children = this.getChildComponents(component);
        for (let i = 0; i < children.length; i++) {
            let child = children[i];
            let childHtml = child != null && typeof child.getHtml === 'function' ? child.getHtml() : null;
            let el = childHtml != null && typeof childHtml.get === 'function' ? childHtml.get() : childHtml;
            let parent = el instanceof Element ? el.parentNode : null;
            let nextSibling = el instanceof Element ? el.nextSibling : null;
            entries.push({child, element: el, parent: parent, nextSibling: nextSibling});
        }
        return entries;
    }

    getChildComponents(component) {
        return component != null && typeof component.getChildComponents === "function"
            ? component.getChildComponents()
            : [];
    }

    detachRebuildChildren(entries) {
        if (!Array.isArray(entries)) {
            return;
        }

        for (let i = 0; i < entries.length; i++) {
            let element = entries[i].element;
            if (element instanceof Element && element.parentNode != null) {
                element.parentNode.removeChild(element);
            }
        }
    }

    restoreFailedRebuild(component, state) {
        if (state.dndRuntimeSuspended) {
            this.uninstallDndRuntime(component);
        }

        let currentElement = component.html != null && typeof component.html.get === "function"
            ? component.html.get()
            : component.html;
        component.html = state.oldHtml;

        if (state.oldElement instanceof Element) {
            if (currentElement instanceof Element
                && currentElement !== state.oldElement
                && currentElement.parentNode != null) {
                currentElement.parentNode.replaceChild(state.oldElement, currentElement);
            } else if (state.oldElement.parentNode == null && state.oldParent != null) {
                if (state.oldNextSibling != null && state.oldNextSibling.parentNode === state.oldParent) {
                    state.oldParent.insertBefore(state.oldElement, state.oldNextSibling);
                } else {
                    state.oldParent.appendChild(state.oldElement);
                }
            }
        }

        this.restoreDetachedChildren(state.childEntries);

        if (state.dndRuntimeSuspended) {
            this.installDndRuntime(component);
        }
        if (state.wasInserted && state.domListenersSuspended) {
            this.installDomListeners(component);
        }
    }

    restoreDetachedChildren(entries) {
        if (!Array.isArray(entries)) {
            return;
        }

        for (let i = 0; i < entries.length; i++) {
            let {element, parent, nextSibling} = entries[i];
            if (!(element instanceof Element) || parent == null) {
                continue;
            }
            if (element.parentNode === parent) {
                continue;
            }
            if (element.parentNode != null) {
                element.parentNode.removeChild(element);
            }
            if (nextSibling != null && nextSibling.parentNode === parent) {
                parent.insertBefore(element, nextSibling);
            } else {
                parent.appendChild(element);
            }
        }
    }

    replaceRebuildRoot(component, oldElement, oldHtml) {
        let oldEl = oldElement != null ? oldElement
            : oldHtml != null && typeof oldHtml.get === 'function' ? oldHtml.get() : oldHtml;
        let newEl = component.html != null && typeof component.html.get === 'function'
            ? component.html.get() : component.html;
        if (oldEl instanceof Element && oldEl.parentNode != null && newEl instanceof Element) {
            oldEl.parentNode.replaceChild(newEl, oldEl);
            return true;
        }
        return false;
    }

    reattachChildrenAfterRebuild(component, entries) {
        for (let i = 0; i < entries.length; i++) {
            let {child, element} = entries[i];
            if (!(element instanceof Element)) {
                continue;
            }
            let role = child.getRole();
            let target = this.resolveRebuildChildRoleTarget(component, role);
            target.appendChild(element);
        }
    }

    validateRebuildChildTargets(component, entries) {
        if (!Array.isArray(entries)) {
            return true;
        }

        for (let i = 0; i < entries.length; i++) {
            let {child, element} = entries[i];
            if (!(element instanceof Element)) {
                continue;
            }
            this.resolveRebuildChildRoleTarget(component, child.getRole());
        }
        return true;
    }

    resolveRebuildChildRoleTarget(component, role) {
        let selector = this.getRoleSelector(component, role);
        if (typeof role === "string" && role.length > 0 && selector == null) {
            let componentName = this.getComponentTypeName(component) || component.constructor.name;
            throw new Error(componentName + ' role template missing target selector for child role "' + role + '".');
        }

        let root = component.html != null && typeof component.html.get === "function"
            ? component.html.get()
            : component.html;
        if (!(root instanceof Element)) {
            let componentName = this.getComponentTypeName(component) || component.constructor.name;
            throw new Error(componentName + " rebuild html root is not available.");
        }

        if (selector == null || selector === "") {
            return root;
        }

        let target = root.querySelector(selector);
        if (!(target instanceof Element)) {
            let componentName = this.getComponentTypeName(component) || component.constructor.name;
            throw new Error(componentName + ' role template selector "' + selector + '" did not match child role "' + role + '".');
        }
        return target;
    }

    // --- Element resolution ---

    resolveElement(component) {
        if (component == null || typeof component.getId !== "function") {
            return null;
        }
        let documentElement = document.getElementById(component.getId());
        if (documentElement != null) {
            return documentElement;
        }
        let html = component.getHtml();
        if (html != null && typeof html.get === "function") {
            return html.get();
        }
        return null;
    }

    bounds(component) {
        if (component.isDocumentInserted()) {
            let el = $("#" + component.getId());
            let domEl = el ? el.get() : null;
            if (domEl) {
                let rect = domEl.getBoundingClientRect();
                component.x = rect.left;
                component.y = rect.top;
                component.width = rect.width;
                component.height = rect.height;
            }
        }
    }

    getHtml(component) {
        let topAncestor = component.getTopAncestor();
        if (component.isDocumentInserted()) {
            let html = $("#" + component.getId());
            if (html != null && html.get() != null) {
                return html;
            }
            return component.html != null ? component.html : html;
        }
        if (topAncestor === component) {
            return component.html;
        }
        let html = topAncestor.getHtml();
        if (html) {
            return $(html).find("#" + component.getId());
        }
        return null;
    }

    getTemplate(component) {
        let tpl = this.getRoleTemplate(component);
        if (tpl != null && tpl.html != null) {
            return tpl.html;
        }
        throw new Error("Unimplemented component template");
    }

    createHtmlFromTemplate(component, template = null) {
        let sourceTemplate = template;
        let tpl = this.getRoleTemplate(component);
        if (tpl != null && tpl.html != null) {
            sourceTemplate = tpl.html;
        }
        if (sourceTemplate == null) {
            throw new Error("Unimplemented component template");
        }
        let element = cloneTemplateElement(sourceTemplate);
        if (!(element instanceof Element)) {
            throw new Error(component.constructor.name + " template root element is not available");
        }

        let html = $(element).attr("id", component.getId());
        component.html = html;
        return html;
    }

    // --- UI install/uninstall ---

    installUI(component) {
        bindComponentScope(component, scopeOf(component.getBus?.()));
        component.addComponentChangeListener(this);
        component.addPropertyChangeListener(this.compHandler);
        component.addDocumentChangedListener(this.handler);
        let id = this.createId();
        component.setId('ym-' + id);
        this.installListeners(component);
        component.setHierarchyManager(this.hierarchyManager);
        this.installModels(component);
        this.createHtml(component);
        this.installDndRuntime(component);
        this.subscribeToTheme(component);
        if (component.isVisible()) {
            component.fireComponentVisible();
        } else {
            component.fireComponentHide();
        }
    }

    subscribeToTheme(component) {
        let ui = this;
        let themeListener = {
            themeChanged(oldTheme, newTheme) {
                if (component.roleTemplate != null) {
                    return;
                }
                ui.rebuildHtml(component);
            }
        };
        component._themeListener = themeListener;
        this.getThemeManager(component).addThemeChangeListener(themeListener);
    }

    unsubscribeFromTheme(component) {
        if (component._themeListener != null) {
            this.getThemeManager(component).removeThemeChangeListener(component._themeListener);
            component._themeListener = null;
        }
    }

    getThemeManager(component) {
        return scopeOf(component)?.themeManager ?? ThemeManager.getInstance();
    }

    getDragEngine(component) {
        return scopeOf(component)?.dragEngine ?? this.dragEngine;
    }

    attachToEditor(component, bus, previousBus) {
        const next = scopeOf(bus);
        const previous = scopeOf(component);
        if (previous === next) return;
        if (!next) {
            // Components receive null during construction, before their parent joins the editor.
            if (scopeOf(previousBus) !== previous || previous.destroyed) return;
            detachedTemplates.set(component, this.getRoleTemplate(component));
            this.uninstallDndRuntime(component);
            this.unsubscribeFromTheme(component);
            releaseScope(component);
            return;
        }
        const previousTemplate = detachedTemplates.has(component)
            ? detachedTemplates.get(component)
            : this.getRoleTemplate(component);
        detachedTemplates.delete(component);
        this.uninstallDndRuntime(component);
        this.unsubscribeFromTheme(component);
        bindComponentScope(component, next);
        this.subscribeToTheme(component);
        if (previousTemplate !== this.getRoleTemplate(component)) {
            this.rebuildHtml(component);
        } else {
            this.installDndRuntime(component);
        }
    }

    installModels(component) {

    }

    createHtml(component) {
        let tpl = this.getRoleTemplate(component);
        if (tpl != null && tpl.html != null) {
            this.createHtmlFromTemplate(component, tpl.html);
            validateRoleTemplate(tpl, component.html, this.getComponentTypeName(component));
        }
    }

    installListeners(component) {

    }

    uninstallListeners(component) {

    }

    uninstallUI(component) {
        detachedTemplates.delete(component);
        this.uninstallDndRuntime(component);
        this.unsubscribeFromTheme(component);
        component.removeComponentChangeListener(this);
        component.removePropertyChangeListener(this.compHandler);
        component.removeDocumentChangedListener(this.handler);
        this.uninstallListeners(component);
        releaseScope(component);
    }

    transform(component) {

    }

    componentVisible(event) {
        this.syncVisibility(event.getSource());
    }

    componentHidden(event) {
        this.syncVisibility(event.getSource());
    }

    syncVisibility(component) {
        let html = component.getHtml();
        if (html) {
            $(html).css('display', component.isVisible() ? '' : 'none');
        }
    }

}

class DocumentHandler {

    insert(event) {
        let component = event.getChild();
        let ui = component.getUI();
        ui.htmlInserted(component);
        component.html = undefined;
        component.transform(component);
    }

    remove(event) {
        let component = event.getChild();
        let ui = component.getUI();
        ui.htmlRemoved(component);
        component.transform(component);
    }

}

class ComponentHandler {

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();

        if (name === 'COMPONENT_ADDED') {
            let parent = propertyEvent.getSource();
            let ui = parent.getUI();
            let child = propertyEvent.getNewValue();
            ui.insertChild(parent, child);
            child.html = undefined;
        } else if (name === 'COMPONENT_REMOVED') {
            let parent = propertyEvent.getSource();
            let ui = parent.getUI();
            let child = propertyEvent.getNewValue();
            ui.removeChild(parent, child);
        } else if (name === 'ROLE_TEMPLATE_CHANGED') {
            let component = propertyEvent.getSource();
            let ui = component.getUI();
            if (ui != null) {
                ui.rebuildHtml(component);
            }
        }
    }

}
