import ComponentUI from "./ComponentUI";
import container from '../html/frame/frame-container.html';
import Bootstrap from "../../bootstrap/Bootstrap";
import $ from "jquery";

export default class FrameUI extends ComponentUI {

    constructor(frame) {
        super();
        this.frame = frame;
        this.bus = null;
    }

    static createUi(comp) {
        return new FrameUI(comp);
    }

    createHtml(comp) {
        comp.html = $(container).attr('id', comp.getID());
    }

    installListeners(comp) {
        comp.addPropertyChengeListener(this);
    }

    uninstallListeners(comp) {
        comp.removePropertyChengeListener(this);
    }

    getDefaultChildsIndicate(comp) {
        return '.cmln-editor-space';
    }

    getDefaultChildsIndicateLeft(comp) {
        return '.cmln-instruments-space';
    }

    getDefaultChildsIndicateRight(comp) {
        return '.cmln-palette-space';
    }

    getDefaultChildsIndicateTop(comp) {
        return '.cmln-topbar-space';
    }

    getDefaultChildsIndicateBottom(comp) {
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

    componentVisible(e) {
        let frame = e.getSource();
        let parent = frame.getParent();
        if (parent == null) {
            let html = frame.getHtml();
            $(html).appendTo(frame.getIndicateInsert());
            frame.insertToDocument();
            return;
        }
        let html = frame.getHtml();
        $(html).css('display', '');
    }

    componentHiden(e) {
        let frame = e.getSource();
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
