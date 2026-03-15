import HierarchyManager from "../HierarchyManager";
import LayoutManager from "../LayoutManager";
import DnDDomBridge from "../../dnd/DnDDomBridge";
import $ from "../../utils/DOMUtils.js";
import {cloneTemplateElement, readTemplateVariant} from "./TemplateSupport";

var documentHandler = null;
var componentHandler = null;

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
        this.layoutManager = this.createLayoutManager();
        this.template = null;
        this.templateVariants = null;
        this.dndBridges = new WeakMap();
        this.dndBindings = new WeakMap();
    }

    createHierarchyManager() {
        return new HierarchyManager();
    }

    createLayoutManager() {
        return new LayoutManager();
    }

    createId() {
        return btoa(Math.random()).substring(0, 12);
    }

    getDefaultSpaceSelector(comp) {
        return '';
    }

    getDefaultInsertSpaceSelector(comp) {
        return 'body';
    }

    insertChild(component, child) {
        let selector = child.getInsertSpaceSelector();
        let childHtml = child.getHtml();
        
        if (component.isDocumentInserted()) {
            let parentEl = $("#" + component.getId());
            if (selector) {
                parentEl = parentEl.find(selector);
            }
            if (parentEl && childHtml) {
                parentEl.append(childHtml);
            }
            child.insertToDocument();
            return;
        }

        if (component.getTopAncestor() === component) {
            if (component.html && childHtml) {
                if (selector === '') {
                    $(component.html).append(childHtml);
                } else {
                    let container = $(component.html).find(selector);
                    if (container) {
                        container.append(childHtml);
                    }
                }
            }
            return;
        }

        let ancestor = component.getTopAncestor();
        if (ancestor.html && childHtml) {
            let target = $(ancestor.html).find("#" + component.getId());
            if (selector) {
                target = target.find(selector);
            }
            if (target) {
                target.append(childHtml);
            }
        }
    }

    removeChild(component, child) {
        let childHtml = child.getHtml();
        
        if (component.isDocumentInserted()) {
            let hChild = childHtml ? childHtml.clone() : null;
            let el = $("#" + child.getId());
            if (el) {
                el.remove();
            }
            child.html = hChild;
            child.removeFromDocument();
            return;
        }

        if (component.getTopAncestor() === component) {
            let hChild = childHtml ? childHtml.clone() : null;
            if (component.html) {
                let el = $(component.html).find('#' + child.getId());
                if (el) {
                    el.remove();
                }
            }
            child.html = hChild;
            return;
        }

        let hChild = childHtml ? $(childHtml).clone() : null;
        let ancestor = component.getTopAncestor();
        if (ancestor.html) {
            let el = $(ancestor.html).find('#' + child.getId());
            if (el) {
                el.remove();
            }
        }
        child.html = hChild;
    }

    htmlInserted(component) {
    }

    htmlRemoved(component) {
    }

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

    resolveDnDElement(component, attrName) {
        let root = this.resolveElement(component);
        if (!(root instanceof Element)) {
            return null;
        }
        if (root.hasAttribute(attrName)) {
            return root;
        }
        return root.querySelector("[" + attrName + "]") || null;
    }

    resolveDnDSourceElement(component) {
        return this.resolveDnDElement(component, "data-ym-dnd-source");
    }

    resolveDnDTargetElement(component) {
        return this.resolveDnDElement(component, "data-ym-dnd-target");
    }

    resolveDnDService(component) {
        if (component == null || typeof component.getDnDRuntime !== "function") {
            return null;
        }

        let service = component.getDnDRuntime();
        if (service != null) {
            return service;
        }

        if (typeof component.getTopAncestor !== "function") {
            return null;
        }

        let ancestor = component.getTopAncestor();
        if (ancestor == null || ancestor === component || typeof ancestor.getDnDRuntime !== "function") {
            return null;
        }

        return ancestor.getDnDRuntime();
    }

    getDnDBridge(component) {
        let service = this.resolveDnDService(component);
        if (service == null) {
            return null;
        }

        let bridge = this.dndBridges.get(service);
        if (bridge != null) {
            return bridge;
        }

        bridge = new DnDDomBridge(service);
        this.dndBridges.set(service, bridge);
        return bridge;
    }

    resolveDnDBehavior(component) {
        return component != null && typeof component.getDnDBehavior === "function"
            ? component.getDnDBehavior()
            : null;
    }

    resolveDnDCoordinator(component) {
        return component != null && typeof component.getDnDCoordinator === "function"
            ? component.getDnDCoordinator()
            : null;
    }

    resolveDnDSourceSpec(component) {
        let behavior = this.resolveDnDBehavior(component);
        if (behavior == null || typeof behavior.createSourceSpec !== "function") {
            return null;
        }

        let spec = behavior.createSourceSpec(component, {component: component});
        if (spec == null || typeof spec !== "object") {
            return null;
        }
        if (typeof spec.id !== "string" || spec.id.length < 1) {
            return null;
        }
        return spec;
    }

    resolveDnDTargetSpec(component) {
        let behavior = this.resolveDnDBehavior(component);
        if (behavior == null || typeof behavior.createTargetSpec !== "function") {
            return null;
        }

        let spec = behavior.createTargetSpec(component, {component: component});
        if (spec == null || typeof spec !== "object") {
            return null;
        }
        if (typeof spec.id !== "string" || spec.id.length < 1) {
            return null;
        }
        return spec;
    }

    resolveDnDSurfaceSpec(surface) {
        if (surface == null) {
            return null;
        }

        let spec = typeof surface.toTargetSpec === "function"
            ? surface.toTargetSpec()
            : typeof surface.getTargetSpec === "function"
                ? surface.getTargetSpec()
                : surface.targetSpec;

        if (spec == null || typeof spec !== "object") {
            return null;
        }
        if (typeof spec.id !== "string" || spec.id.length < 1) {
            return null;
        }

        return spec;
    }

    resolveDnDSurfaceElement(component, surface, rootElement = null) {
        if (surface == null) {
            return null;
        }

        if (typeof surface.resolveElement === "function") {
            let resolved = surface.resolveElement(rootElement);
            return resolved instanceof Element ? resolved : null;
        }

        if (surface.element instanceof Element) {
            return surface.element;
        }

        let root = rootElement instanceof Element ? rootElement : this.resolveElement(component);
        if (!(root instanceof Element)) {
            return null;
        }

        let selector = typeof surface.getSelector === "function"
            ? surface.getSelector(component)
            : surface.selector;

        if (typeof selector !== "string" || selector.length < 1) {
            return root;
        }

        if (selector === "") {
            return root;
        }

        if (root.matches(selector)) {
            return root;
        }

        return root.querySelector(selector);
    }

    resolveDnDSurfaces(component) {
        let coordinator = this.resolveDnDCoordinator(component);
        if (coordinator != null && typeof coordinator.getSurfaces === "function") {
            let surfaces = coordinator.getSurfaces(component);
            return Array.isArray(surfaces) ? surfaces.filter(Boolean) : [];
        }

        let behavior = this.resolveDnDBehavior(component);
        if (behavior == null || typeof behavior.getSurfaces !== "function") {
            return [];
        }

        let surfaces = behavior.getSurfaces(component, {component: component});
        if (!Array.isArray(surfaces)) {
            return [];
        }

        return surfaces.filter(Boolean);
    }

    attachDnD(component) {
        let bridge = this.getDnDBridge(component);
        if (bridge == null) {
            return;
        }

        let sourceElement = this.resolveDnDSourceElement(component);
        let sourceSpec = this.resolveDnDSourceSpec(component);
        let targetElements = [];

        if (sourceElement != null && sourceSpec != null) {
            bridge.attachSource(sourceElement, sourceSpec);
        }

        let surfaces = this.resolveDnDSurfaces(component);
        if (surfaces.length > 0) {
            let rootElement = this.resolveElement(component);
            for (let i = 0; i < surfaces.length; i++) {
                let surface = surfaces[i];
                let surfaceSpec = this.resolveDnDSurfaceSpec(surface);
                let surfaceElement = this.resolveDnDSurfaceElement(component, surface, rootElement);
                if (!(surfaceElement instanceof Element) || surfaceSpec == null) {
                    continue;
                }
                bridge.attachTarget(surfaceElement, surfaceSpec);
                targetElements.push(surfaceElement);
            }
        } else {
            let targetElement = this.resolveDnDTargetElement(component);
            let targetSpec = this.resolveDnDTargetSpec(component);
            if (targetElement != null && targetSpec != null) {
                bridge.attachTarget(targetElement, targetSpec);
                targetElements.push(targetElement);
            }
        }

        this.dndBindings.set(component, {
            bridge: bridge,
            sourceElement: sourceElement,
            targetElements: targetElements
        });
    }

    detachDnD(component) {
        let binding = this.dndBindings.get(component);
        let bridge = binding != null && binding.bridge != null
            ? binding.bridge
            : this.getDnDBridge(component);
        if (bridge == null) {
            return;
        }
        let sourceElement = binding != null ? binding.sourceElement : this.resolveDnDSourceElement(component);
        let targetElements = binding != null && Array.isArray(binding.targetElements)
            ? binding.targetElements
            : [this.resolveDnDTargetElement(component)];

        if (sourceElement instanceof Element) {
            bridge.detachSource(sourceElement);
        }

        let detached = new Set();
        for (let i = 0; i < targetElements.length; i++) {
            let targetElement = targetElements[i];
            if (!(targetElement instanceof Element) || detached.has(targetElement)) {
                continue;
            }
            detached.add(targetElement);
            bridge.detachTarget(targetElement);
        }

        this.dndBindings.delete(component);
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
            return $("#" + component.getId());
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

    getTemplate(component, {variant = "root", fallback = null} = {}) {
        let override = readTemplateVariant(component, variant);
        if (override != null) {
            return override;
        }

        let ownTemplate = readTemplateVariant(this, variant);
        if (ownTemplate != null) {
            return ownTemplate;
        }

        return fallback;
    }

    createHtmlFromTemplate(component, fallbackTemplate = null, {variant = "root"} = {}) {
        let template = this.getTemplate(component, {
            variant: variant,
            fallback: fallbackTemplate
        });
        let element = cloneTemplateElement(template);
        if (!(element instanceof Element)) {
            return null;
        }

        let html = $(element).attr("id", component.getId());
        component.html = html;
        return html;
    }

    installUI(component) {
        component.addComponentChangeListener(this);
        component.addPropertyChangeListener(this.compHandler);
        component.addDocumentChangedListener(this.handler);
        let id = this.createId();
        component.setId('cmln-' + id);
        this.installListeners(component);
        component.setLayoutManager(this.layoutManager);
        component.setHierarchyManager(this.hierarchyManager);
        this.installModels(component);
        this.createHtml(component);
        if (component.visible) {
            component.fireComponentVisible();
        } else {
            component.fireComponentHide();
        }
    }

    installModels(component) {

    }

    createHtml(component) {

    }

    installListeners(component) {

    }

    uninstallListeners(component) {

    }

    uninstallUI(component) {
        component.removeComponentChangeListener(this);
        component.removePropertyChangeListener(this.compHandler);
        component.removeDocumentChangedListener(this.handler);
        this.uninstallListeners(component);
    }

    transform(component) {

    }

    componentVisible(event) {
        let component = event.getSource();
        let html = component.getHtml();
        if (html) {
            $(html).css('display', '');
        }
    }

    componentHidden(event) {
        let component = event.getSource();
        let html = component.getHtml();
        if (html) {
            $(html).css('display', 'none');
        }
    }

}

class DocumentHandler {

    insert(event) {
        let component = event.getChild();
        let ui = component.getUI();
        ui.htmlInserted(component);
        ui.attachDnD(component);
        component.html = undefined;
        component.transform(component);
    }

    remove(event) {
        let component = event.getChild();
        let ui = component.getUI();
        ui.detachDnD(component);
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
        }
    }

}
