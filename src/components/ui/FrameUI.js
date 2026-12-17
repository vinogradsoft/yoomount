import ComponentUI from "./ComponentUI";
import container from '../../themes/studio/html/frame-container.html';
import {createRoleTemplate} from "./RoleTemplate";
import $ from "../../utils/DOMUtils.js";
import {scopeOf} from "./EditorScope";

const FRAME_OPERATION_NOTICE_CHANGED = "FRAME_OPERATION_NOTICE_CHANGED";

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

    getComponentTypeName() {
        // Frame.getName() holds the application name after the configuration is read.
        return "Frame";
    }

    getBuiltinRoleTemplate() {
        return FRAME_ROLE_TEMPLATE;
    }

    createHtml(component) {
        super.createHtml(component);
        this.applyOperationNoticeState(component);
    }

    installDndRuntime(component) {
        let installed = super.installDndRuntime(component);
        return this.getDragEngine(component).executeAfterCreatingAll(component) || installed;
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
        } else if (name === FRAME_OPERATION_NOTICE_CHANGED) {
            this.applyOperationNoticeState(propertyEvent.getSource());
        }
    }

    transform(component) {
        this.applyOperationNoticeState(component);
    }

    applyOperationNoticeState(component) {
        let html = component != null && typeof component.getHtml === "function"
            ? component.getHtml()
            : null;
        let root = html != null && typeof html.get === "function"
            ? html.get()
            : null;
        if (!(root instanceof Element)) {
            return false;
        }

        let notice = component != null && typeof component.getActiveOperationNotice === "function"
            ? component.getActiveOperationNotice()
            : null;
        if (notice == null) {
            root.classList.remove("blue-rotate");
            root.removeAttribute("data-ym-state-operation-notice");
            root.style.removeProperty("--bg-main-accent");
            return true;
        }

        root.classList.add("blue-rotate");
        root.setAttribute("data-ym-state-operation-notice", "true");
        root.style.setProperty("--bg-main-accent", notice.color);
        return true;
    }

    componentVisible(event) {
        let frame = event.getSource();
        let parent = frame.getParent();
        if (parent == null) {
            let html = frame.getHtml();
            if (html) {
                const target = scopeOf(frame)?.root;
                if (target) {
                    target.append(html.get());
                } else {
                    document.documentElement.setAttribute("data-ym-page", "");
                    $(html).appendTo("body");
                }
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
                frame.html = frame.getHtml();
                const element = frame.html?.get();
                try {
                    frame.removeFromDocument();
                } finally {
                    element?.remove();
                    if (!scopeOf(frame)?.root && !document.body.querySelector(':scope > [data-ym-role="frame-root"]')) {
                        document.documentElement.removeAttribute("data-ym-page");
                    }
                }
            }
            return;
        }
        let html = frame.getHtml();
        $(html).css('display', 'none');
    }
}
