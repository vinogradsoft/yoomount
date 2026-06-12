import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/slider-container.html";
import {createRoleTemplate} from "./RoleTemplate";

const SLIDER_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        label: '[data-ym-role="slider-label"]',
        input: '[data-ym-role="slider-input"]',
        value: '[data-ym-role="slider-value"]'
    },
    defaultRole: "input",
    requiredRoles: ["slider-root", "slider-input", "slider-value"]
});

const SLIDER_UI_LISTENERS = new WeakMap();

function formatSliderValue(value) {
    return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)));
}

var ui = null;
export default class SliderUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new SliderUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return SLIDER_ROLE_TEMPLATE;
    }

    installDomListeners(component) {
        this.uninstallDomListeners(component);

        let input = this.resolveRoleTarget(component, "input");
        if (!(input instanceof HTMLInputElement)) {
            return;
        }

        let inputHandler = () => {
            if (typeof component.requestSetValue === "function") {
                component.requestSetValue(input.valueAsNumber);
            }
        };
        input.addEventListener("input", inputHandler);
        SLIDER_UI_LISTENERS.set(component, {
            input: input,
            inputHandler: inputHandler
        });
    }

    uninstallDomListeners(component) {
        let entry = SLIDER_UI_LISTENERS.get(component);
        if (entry == null) {
            return;
        }

        entry.input.removeEventListener("input", entry.inputHandler);
        SLIDER_UI_LISTENERS.delete(component);
    }

    transform(component) {
        let root = this.resolveElement(component);
        let label = this.resolveRoleTarget(component, "label");
        let input = this.resolveRoleTarget(component, "input");
        let value = this.resolveRoleTarget(component, "value");
        if (!(root instanceof Element) || !(input instanceof HTMLInputElement) || !(value instanceof Element)) {
            return;
        }

        let descriptor = typeof component.getValueDescriptor === "function"
            ? component.getValueDescriptor()
            : {
                min: 0,
                max: 100,
                step: 1,
                value: 0,
                label: "",
                disabled: false
            };

        input.min = String(descriptor.min);
        input.max = String(descriptor.max);
        input.step = String(descriptor.step);
        input.value = String(descriptor.value);
        input.disabled = descriptor.disabled === true;
        input.setAttribute("aria-valuemin", String(descriptor.min));
        input.setAttribute("aria-valuemax", String(descriptor.max));
        input.setAttribute("aria-valuenow", String(descriptor.value));

        root.setAttribute("data-ym-state-disabled", descriptor.disabled === true ? "true" : "false");
        root.style.setProperty("--studio-slider-ratio", this.resolveRatio(descriptor));

        let text = formatSliderValue(descriptor.value);
        value.textContent = text;
        value.setAttribute("aria-hidden", "true");

        if (label instanceof Element) {
            label.textContent = descriptor.label;
            label.setAttribute("data-ym-state-empty", descriptor.label === "" ? "true" : "false");
        }
    }

    resolveRatio(descriptor) {
        let min = Number(descriptor.min);
        let max = Number(descriptor.max);
        let value = Number(descriptor.value);
        if (!Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(value) || max <= min) {
            return "0";
        }
        let ratio = (value - min) / (max - min);
        if (ratio < 0) {
            return "0";
        }
        if (ratio > 1) {
            return "1";
        }
        return String(ratio);
    }
}
