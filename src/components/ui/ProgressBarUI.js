import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/progress-bar-container.html";
import {createRoleTemplate} from "./RoleTemplate";

const PROGRESS_BAR_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        track: '[data-ym-role="progress-bar-track"]',
        value: '[data-ym-role="progress-bar-value"]',
        label: '[data-ym-role="progress-bar-label"]'
    },
    defaultRole: "track",
    requiredRoles: ["progress-bar-root", "progress-bar-track", "progress-bar-value", "progress-bar-label"]
});

function formatPercent(ratio) {
    return Math.round(ratio * 100) + "%";
}

var ui = null;
export default class ProgressBarUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new ProgressBarUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return PROGRESS_BAR_ROLE_TEMPLATE;
    }

    transform(component) {
        let root = this.resolveElement(component);
        let value = this.resolveRoleTarget(component, "value");
        let label = this.resolveRoleTarget(component, "label");
        if (!(root instanceof Element) || !(value instanceof Element) || !(label instanceof Element)) {
            return;
        }

        let descriptor = typeof component.getValueDescriptor === "function"
            ? component.getValueDescriptor()
            : {
                min: 0,
                max: 100,
                value: 0,
                ratio: 0,
                label: "",
                indeterminate: false
            };
        let ratio = Number.isFinite(descriptor.ratio) ? descriptor.ratio : 0;
        let indeterminate = descriptor.indeterminate === true;
        let labelText = descriptor.label !== "" ? descriptor.label : formatPercent(ratio);

        root.setAttribute("role", "progressbar");
        root.setAttribute("aria-valuemin", String(descriptor.min));
        root.setAttribute("aria-valuemax", String(descriptor.max));
        root.setAttribute("data-ym-state-indeterminate", indeterminate ? "true" : "false");
        if (indeterminate) {
            root.removeAttribute("aria-valuenow");
        } else {
            root.setAttribute("aria-valuenow", String(descriptor.value));
        }
        root.style.setProperty("--studio-progress-bar-ratio", String(Math.max(0, Math.min(1, ratio))));

        value.style.inlineSize = indeterminate ? "" : "calc(var(--studio-progress-bar-ratio) * 100%)";
        label.textContent = labelText;
    }
}
