import ComponentUI from "./ComponentUI";
import container from '../html/frame-container.html';
import {assertRequiredRoles} from "./RoleContract";
import $ from "../../utils/DOMUtils.js";

export default class FrameUI extends ComponentUI {

    constructor(frame) {
        super();
        this.frame = frame;
        this.bus = null;
    }

    static createUi(component) {
        return new FrameUI(component);
    }

    getTemplate(component) {
        if (component != null && component.template != null) {
            return component.template;
        }
        return container;
    }

    detectDnd(component) {

    }

    createHtml(component) {
        this.createHtmlFromTemplate(component, this.getTemplate(component));
        this.dragEngine.executeAfterCreatingAll(component);
        console.log(component.html);
        assertRequiredRoles("Frame", component.html, [
            "frame-root",
            "frame-top",
            "frame-left",
            "frame-center",
            "frame-right",
            "frame-bottom"
        ]);
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    getDefaultSpaceSelector(component) {
        return '[data-ym-role="frame-center"]';
    }

    getDefaultLeftSpaceSelector(component) {
        return '[data-ym-role="frame-left"]';
    }

    getDefaultRightSpaceSelector(component) {
        return '[data-ym-role="frame-right"]';
    }

    getDefaultTopSpaceSelector(component) {
        return '[data-ym-role="frame-top"]';
    }

    getDefaultBottomSpaceSelector(component) {
        return '[data-ym-role="frame-bottom"]';
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'BUS_CHANGED') {
            this.bus = propertyEvent.getNewValue();
        }
    }

    componentVisible(event) {
        let frame = event.getSource();
        let parent = frame.getParent();
        if (parent == null) {
            let html = frame.getHtml();
            if (html) {
                $(html).appendTo(frame.getInsertSpaceSelector());
                frame.insertToDocument();
            }
            return;
        }
        let html = frame.getHtml();
        if (html) {
            $(html).css('display', '');
        }
    }

    componentHidden(event) {
        let frame = event.getSource();
        let parent = frame.getParent();
        if (parent == null) {
            if (frame.isDocumentInserted()) {
                let selector = '#' + frame.getId();
                frame.html = $('#' + frame.getId()).clone();
                $(selector).remove();
                frame.removeFromDocument();
            }
            return;
        }
        let html = frame.getHtml();
        $(html).css('display', 'none');
    }
}
