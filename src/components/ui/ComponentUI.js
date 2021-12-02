import HierarchyManager from "../HierarchyManager";
import LayoutManager from "../LayoutManager";
import $ from "jquery";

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
        if (component.isDocumentInserted()) {
            $("#" + component.getID() + ' ' + selector).append(child.getHtml());
            child.insertToDocument();
            return;
        }

        if (component.getTopAncestor() === component) {
            if (selector === '') {
                $(component.html).append(child.getHtml());
            } else {
                $(component.html).find(selector).append(child.getHtml());
            }
            return;
        }

        let ancestor = component.getTopAncestor();
        $(ancestor.html).find("#" + component.getID() + ' ' + selector).append(child.getHtml());
    }

    removeChild(component, child) {
        if (component.isDocumentInserted()) {
            let hChild = child.getHtml().clone();
            $("#" + child.getID()).remove();
            child.html = hChild;
            child.removeFromDocument();
            return;
        }

        if (component.getTopAncestor() === component) {
            let hChild = child.getHtml().clone();
            $(component.html).find('#' + child.getID()).remove();
            child.html = hChild;

            return;
        }

        let hChild = $(child.getHtml()).clone();
        let ancestor = component.getTopAncestor();
        $(ancestor.html).find('#' + child.getID()).remove();
        child.html = hChild;
    }

    htmlInserted(component) {
    }

    htmlRemoved(component) {
    }

    bounds(component) {
        if (component.isDocumentInserted()) {
            let rect = $('#' + component.getID())[0].getBoundingClientRect();
            component.x = rect.left;
            component.y = rect.top;
            component.width = rect.width;
            component.height = rect.height;
        }
    }

    getHtml(component) {
        let topAncestor = component.getTopAncestor();
        if (component.isDocumentInserted()) {
            return $("#" + component.getID());
        }
        if (topAncestor === component) {
            return component.html;
        }
        let html = topAncestor.getHtml();
        return $(html).find("#" + component.getID());
    }

    installUI(component) {
        component.addComponentChangeListener(this);
        component.addPropertyChangeListener(this.compHandler);
        component.addDocumentChangedListener(this.handler);
        let id = this.createId();
        component.setID('cmln-' + id);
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
        $(html).css('display', '');
    }

    componentHidden(event) {
        let component = event.getSource();
        let html = component.getHtml();
        $(html).css('display', 'none');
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

