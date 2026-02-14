import ComponentUI from "./ComponentUI";
import container from '../html/frame/frame-container.html';
import Bootstrap from "../../bootstrap/Bootstrap";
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

    createHtml(component) {
        component.html = $(container).attr('id', component.getID());
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    getDefaultSpaceSelector(component) {
        return '.cmln-editor-space';
    }

    getDefaultLeftSpaceSelector(component) {
        return '.cmln-instruments-space';
    }

    getDefaultRightSpaceSelector(component) {
        return '.cmln-palette-space';
    }

    getDefaultTopSpaceSelector(component) {
        return '.cmln-topbar-space';
    }

    getDefaultBottomSpaceSelector(component) {
        return '.cmln-statusbar-space';
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'MASTER_CHANGED') {
            let master = propertyEvent.getNewValue();
            let bootstrap = new Bootstrap(this.frame);
            bootstrap.setMaster(master);
            this.bus = bootstrap.bus;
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
                let selector = '#' + frame.getID();
                frame.html = $('#' + frame.getID()).clone();
                $(selector).remove();
                frame.removeFromDocument();
            }
            return;
        }
        let html = frame.getHtml();
        $(html).css('display', 'none');
    }
}
