import HierarchyManager from "../HierarchyManager";
import LayoutManager from "../LayoutManager";
import DocumentEvent from "../event/DocumentEvent";
import $ from "jquery";

var documentHandler = null;
var componentHandler = null;

/**
 * 
 */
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

    getDefaultChildsIndicate(comp) {
        return '';
    }

    getDefaltIndicateInsert(comp) {
        return 'body';
    }

    insertChild(component, child) {
        let indicator = child.getIndicateInsert();
        if (component.isDocumentInserted()) {
            $("#" + component.getID() + ' ' + indicator).append(child.getHtml());
            child.insertToDocument();
            return;
        }

        if (component.getTopAncestor() === component) {
            if (indicator === '') {
                $(component.html).append(child.getHtml());
            } else {
                $(component.html).find(indicator).append(child.getHtml());
            }
            return;
        }

        let ancestor = component.getTopAncestor();
        $(ancestor.html).find("#" + component.getID() + ' ' + indicator).append(child.getHtml());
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

    bounds(comp) {
        if (comp.isDocumentInserted()) {
            let rect = $('#' + comp.getID())[0].getBoundingClientRect();
            comp.x = rect.left;
            comp.y = rect.top;
            comp.width = rect.width;
            comp.height = rect.height;
        }
    }

    getHtml(comp) {
        let topAncestor = comp.getTopAncestor();
        if (comp.isDocumentInserted()) {
            return $("#" + comp.getID());
        }
        if (topAncestor === comp) {
            return comp.html;
        }
        let html = topAncestor.getHtml();
        return $(html).find("#" + comp.getID());
    }

    installUI(comp) {
        comp.addComponentChengeListener(this);
        comp.addPropertyChengeListener(this.compHandler);
        comp.addDocumentChangedListener(this.handler);
        let id = this.createId();
        comp.setID('cmln-' + id);
        this.installListeners(comp);
        comp.setLayoutManager(this.layoutManager);
        comp.setHierarchyManager(this.hierarchyManager);
        this.installModels(comp);
        this.createHtml(comp);
        if (comp.visible) {
            comp.fireComponentVisible();
        } else {
            comp.fireComponentHiden();
        }
    }

    installModels(comp) {

    }

    createHtml(comp) {

    }

    installListeners(comp) {

    }

    uninstallListeners(comp) {

    }

    uninstallUI(comp) {
        comp.removeComponentChengeListener(this);
        comp.removePropertyChengeListener(this.compHandler);
        comp.removeDocumentChangedListener(this.handler);
        this.uninstallListeners(comp);
    }

    transform(comp) {

    }

    componentVisible(e) {
        let component = e.getSource();
        let html = component.getHtml();
        $(html).css('display', '');
    }

    componentHiden(e) {
        let component = e.getSource();
        let html = component.getHtml();
        $(html).css('display', 'none');
    }

}

class DocumentHandler {

    insert(e) {
        let component = e.getChild();
        let ui = component.getUI();
        ui.htmlInserted(component);
        component.html = undefined;
        component.transform(component);
    }

    remove(e) {
        let component = e.getChild();
        let ui = component.getUI();
        ui.htmlRemoved(component);
        component.transform(component);
    }

}

class ComponentHandler {

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name === 'COMPONENT_ADDED') {
            let parent = proppertyEvent.getSource();
            let ui = parent.getUI();
            let child = proppertyEvent.getNewValue();
            ui.insertChild(parent, child);
            child.html = undefined;
        } else if (name === 'COMPONENT_REMOVED') {
            let parent = proppertyEvent.getSource();
            let ui = parent.getUI();
            let child = proppertyEvent.getNewValue();
            ui.removeChild(parent, child);
        }
    }

}

