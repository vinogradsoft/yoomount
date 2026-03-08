import ComponentUI from "./ComponentUI";
import container from '../html/frame-container.html';
import Bootstrap from "../../bootstrap/Bootstrap";
import {assertRequiredRoles} from "./RoleContract";
import $ from "../../utils/DOMUtils.js";

export default class FrameUI extends ComponentUI {

    constructor(frame) {
        super();
        this.frame = frame;
        this.bus = null;
        this.bootstrap = null;
    }

    static createUi(component) {
        return new FrameUI(component);
    }

    createHtml(component) {
        component.html = $(container).attr('id', component.getId());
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
        if (name === 'RUNTIME_CONFIG_CHANGED') {
            let runtimeConfig = propertyEvent.getNewValue();
            if (this.bootstrap == null) {
                this.bootstrap = new Bootstrap(this.frame);
            }
            this.bootstrap.setRuntimeConfig(runtimeConfig);
            this.bus = this.bootstrap.bus;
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
