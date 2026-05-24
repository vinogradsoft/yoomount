import ComponentUI from "./ComponentUI";
import container from '../../themes/studio/html/frame-container.html';
import {createRoleTemplate} from "./RoleTemplate";
import $ from "../../utils/DOMUtils.js";

const FRAME_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        top:    '[data-ym-role="frame-top"]',
        left:   '[data-ym-role="frame-left"]',
        center: '[data-ym-role="frame-center"]',
        right:  '[data-ym-role="frame-right"]',
        bottom: '[data-ym-role="frame-bottom"]'
    },
    defaultRole: 'center',
    requiredRoles: ['frame-root', 'frame-top', 'frame-left', 'frame-center', 'frame-right', 'frame-bottom']
});

export default class FrameUI extends ComponentUI {

    constructor(frame) {
        super();
        this.frame = frame;
        this.bus = null;
    }

    static createUi(component) {
        return new FrameUI(component);
    }

    getBuiltinRoleTemplate() {
        return FRAME_ROLE_TEMPLATE;
    }

    createHtml(component) {
        super.createHtml(component);
    }

    installDndRuntime(component) {
        let installed = super.installDndRuntime(component);
        return this.dragEngine.executeAfterCreatingAll(component) || installed;
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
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
                $(html).appendTo('body');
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
