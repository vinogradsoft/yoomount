import HierarchyManager from "../HierarchyManager";
import LayoutManager from "../LayoutManager";
import $ from "../../utils/DOMUtils.js";
import {cloneTemplateElement} from "./TemplateSupport";
import DragEngine from "../../dnd2/DragEngine";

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
        this.dragEngine = DragEngine.getInstance();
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

    resolveInsertSelector(component, {slot = null, selector = null} = {}) {
        if (typeof selector === "string") {
            return selector;
        }

        if (typeof slot === "string" && slot.length > 0) {
            if (component != null && typeof component.getSlotSelector === "function") {
                try {
                    return component.getSlotSelector(slot);
                } catch (error) {
                }
            }
            return slot;
        }

        return null;
    }

    resolveInsertTarget(component, {slot = null, selector = null} = {}) {
        let targetSelector = this.resolveInsertSelector(component, {slot, selector});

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

            if (targetSelector === '') {
                return $(component.html);
            }

            return targetSelector ? $(component.html).find(targetSelector) : $(component.html);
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

    insertNode(component, node, {index = null, slot = null, selector = null, excludeElements = null} = {}) {
        if (!(node instanceof Element)) {
            return null;
        }

        let target = this.resolveInsertTarget(component, {slot, selector});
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

    getDraggableProgram(component) {
        return component.draggableProgram;
    }

    insertGhost(component, node, space, index) {
        let selector = component.getSpaceSelector();
        let html = component.getHtml().get();
        let element = html.querySelector(selector);
        element.insertBefore(node, element.childNodes[index]);
    }

    insertElement(roleElement, Ghost, index) {
        const items = Array.from(roleElement.childNodes)
            .filter((node) => node.nodeType === Node.ELEMENT_NODE);
        roleElement.insertBefore(Ghost, roleElement.childNodes[index]);
    }

    insertChild(component, child) {
        let selector = child.getInsertSpaceSelector();
        let childHtml = child.getHtml();

        let parentEl = this.resolveInsertTarget(component, {selector});
        if (component.isDocumentInserted()) {
            if (parentEl && childHtml) {
                parentEl.append(childHtml);
            }
            child.insertToDocument();
            return;
        }

        if (component.getTopAncestor() === component) {
            if (component.html && childHtml) {
                let container = this.resolveInsertTarget(component, {selector});
                if (container) {
                    container.append(childHtml);
                }
            }
            return;
        }

        if (parentEl && childHtml) {
            parentEl.append(childHtml);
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

    getTemplate(component) {
        if (component != null && component.template != null) {
            return component.template;
        }
        throw new Error("Unimplemented component template");
    }

    createHtmlFromTemplate(component, template = null) {
        let sourceTemplate = this.getTemplate(component);
        if (sourceTemplate == null) {
            sourceTemplate = template;
        }
        let element = cloneTemplateElement(sourceTemplate);
        if (!(element instanceof Element)) {
            throw new Error(component.constructor.name + " template root element is not available");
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

    getDragEngine() {
        return this.dragEngine;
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
        }
    }

}
