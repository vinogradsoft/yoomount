import container from '../../themes/studio/html/tab-container.html';
import Model from "../TabModel";
import ActionEvent from "../event/ActionEvent";
import ToolUI from "./ToolUI";
import {createRoleTemplate} from "./RoleTemplate";
import {setStateFlag} from "./StateContract";
import $ from "../../utils/DOMUtils.js";
import TabDraggableProgram from "../../dnd2/TabDraggableProgram";

const TAB_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {},
    defaultRole: null,
    requiredRoles: ['tab-root', 'tab-icon', 'tab-title', 'tab-close-trigger']
});

var ui = null;

function isTabEffectivelyClosable(component) {
    let parent = component != null && typeof component.getParent === "function"
        ? component.getParent()
        : null;
    if (parent != null && typeof parent.isTabClosable === "function") {
        return parent.isTabClosable(component);
    }
    return typeof component.isClosable === 'function' ? component.isClosable() : true;
}

export default class TabUI extends ToolUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new TabUI();
            return ui;
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return TAB_ROLE_TEMPLATE;
    }

    createHtml(component) {
        super.createHtml(component);
        component.setDraggableProgram(new TabDraggableProgram());
    }

    createModel(component) {
        return new Model();
    }

    transform(component) {
        let model = component.getModel();
        let html = component.getHtml();
        if (!model) {
            return;
        }

        let enabled = model.isEnabled();

        if (enabled) {
            setStateFlag(html, "disabled", false);
        } else {
            setStateFlag(html, "disabled", true);
        }

        this.renderLabel(component, html);
        this.renderIcon(component, html);
        this.renderClosable(component, html);
        this.renderDirty(component, html);
    }

    renderLabel(component, html) {
        let el = $(html).find('[data-ym-role="tab-title"]');
        if (el) el.html(this.normalizeHtmlContent(component.getLabel()));
    }

    renderIcon(component, html) {
        let el = $(html).find('[data-ym-role="tab-icon"]');
        if (el) el.html(this.normalizeHtmlContent(component.getIcon()));
    }

    renderClosable(component, html) {
        let closable = isTabEffectivelyClosable(component);
        let closeEl = $(html).find('[data-ym-role="tab-close-trigger"]');
        if (!closeEl) {
            return;
        }
        if (closable) {
            closeEl.css({
                display: 'flex',
                visibility: 'visible',
                pointerEvents: ''
            });
            closeEl.removeAttr('aria-hidden');
            closeEl.removeAttr('tabindex');
            closeEl.removeAttr('disabled');
            setStateFlag(html, "closable", true);
        } else {
            closeEl.css({
                display: 'flex',
                visibility: 'hidden',
                pointerEvents: 'none'
            });
            closeEl.attr('aria-hidden', 'true');
            closeEl.attr('tabindex', '-1');
            closeEl.attr('disabled', 'disabled');
            setStateFlag(html, "closable", false);
        }
    }

    renderDirty(component, html) {
        let dirty = typeof component.isDirty === 'function' ? component.isDirty() : false;
        setStateFlag(html, "dirty", dirty);
    }

    installDomListeners(component) {
        $("#" + component.getId()).on('click', '[data-ym-role="tab-close-trigger"]', {component: component}, this.actionPerformed);
    }

    uninstallDomListeners(component) {
        $("#" + component.getId()).off('click', '[data-ym-role="tab-close-trigger"]', this.actionPerformed);
    }

    htmlInserted(component) {
        super.htmlInserted(component);
    }

    htmlRemoved(component) {
        super.htmlRemoved(component);
    }

    actionPerformed(event) {
        event.preventDefault();
        event.stopPropagation();

        let component = event.data.component;
        if (!component.isEnable()) {
            return;
        }
        if (!isTabEffectivelyClosable(component)) {
            return;
        }
        let actionEvent = new ActionEvent(component, component.getActionCommand());
        component.actionPerformed(actionEvent);
    }

}
