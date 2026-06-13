import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/color-picker-container.html";
import {resolveColorPickerRgba} from "../ColorPickerModel";
import {createRoleTemplate} from "./RoleTemplate";

const COLOR_PICKER_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        label: '[data-ym-role="color-picker-label"]',
        input: '[data-ym-role="color-picker-input"]',
        alphaInput: '[data-ym-role="color-picker-alpha-input"]',
        alphaValue: '[data-ym-role="color-picker-alpha-value"]',
        preview: '[data-ym-role="color-picker-preview"]',
        value: '[data-ym-role="color-picker-value"]'
    },
    defaultRole: "input",
    requiredRoles: [
        "color-picker-root",
        "color-picker-input",
        "color-picker-alpha-input",
        "color-picker-alpha-value",
        "color-picker-preview",
        "color-picker-value"
    ]
});

const COLOR_PICKER_UI_LISTENERS = new WeakMap();

function formatColorPickerAlpha(alpha) {
    return String(Math.round(Number(alpha) * 100)) + "%";
}

var ui = null;
export default class ColorPickerUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new ColorPickerUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return COLOR_PICKER_ROLE_TEMPLATE;
    }

    installDomListeners(component) {
        this.uninstallDomListeners(component);

        let input = this.resolveRoleTarget(component, "input");
        let alphaInput = this.resolveRoleTarget(component, "alphaInput");
        if (!(input instanceof HTMLInputElement) || !(alphaInput instanceof HTMLInputElement)) {
            return;
        }

        let inputHandler = () => {
            if (typeof component.requestSetValue === "function") {
                component.requestSetValue(input.value);
            }
        };
        let alphaInputHandler = () => {
            if (typeof component.requestSetAlpha === "function") {
                component.requestSetAlpha(alphaInput.valueAsNumber / 100);
            }
        };
        input.addEventListener("input", inputHandler);
        input.addEventListener("change", inputHandler);
        alphaInput.addEventListener("input", alphaInputHandler);
        alphaInput.addEventListener("change", alphaInputHandler);
        COLOR_PICKER_UI_LISTENERS.set(component, {
            input: input,
            inputHandler: inputHandler,
            alphaInput: alphaInput,
            alphaInputHandler: alphaInputHandler
        });
    }

    uninstallDomListeners(component) {
        let entry = COLOR_PICKER_UI_LISTENERS.get(component);
        if (entry == null) {
            return;
        }

        entry.input.removeEventListener("input", entry.inputHandler);
        entry.input.removeEventListener("change", entry.inputHandler);
        entry.alphaInput.removeEventListener("input", entry.alphaInputHandler);
        entry.alphaInput.removeEventListener("change", entry.alphaInputHandler);
        COLOR_PICKER_UI_LISTENERS.delete(component);
    }

    transform(component) {
        let root = this.resolveElement(component);
        let label = this.resolveRoleTarget(component, "label");
        let input = this.resolveRoleTarget(component, "input");
        let alphaInput = this.resolveRoleTarget(component, "alphaInput");
        let alphaValue = this.resolveRoleTarget(component, "alphaValue");
        let preview = this.resolveRoleTarget(component, "preview");
        let value = this.resolveRoleTarget(component, "value");
        if (!(root instanceof Element)
            || !(input instanceof HTMLInputElement)
            || !(alphaInput instanceof HTMLInputElement)
            || !(alphaValue instanceof Element)
            || !(preview instanceof Element)
            || !(value instanceof Element)) {
            return;
        }

        let descriptor = typeof component.getValueDescriptor === "function"
            ? component.getValueDescriptor()
            : {
                value: "#000000",
                alpha: 1,
                label: "",
                disabled: false
            };
        let alphaPercent = Math.round(Number(descriptor.alpha) * 100);
        let rgba = resolveColorPickerRgba(descriptor.value, descriptor.alpha);

        input.type = "color";
        input.value = descriptor.value;
        input.disabled = descriptor.disabled === true;
        input.setAttribute("aria-label", descriptor.label || "Color");
        alphaInput.type = "range";
        alphaInput.min = "0";
        alphaInput.max = "100";
        alphaInput.step = "1";
        alphaInput.value = String(alphaPercent);
        alphaInput.disabled = descriptor.disabled === true;
        alphaInput.setAttribute("aria-valuemin", "0");
        alphaInput.setAttribute("aria-valuemax", "100");
        alphaInput.setAttribute("aria-valuenow", String(alphaPercent));
        alphaInput.setAttribute("aria-label", (descriptor.label || "Color") + " opacity");

        root.setAttribute("data-ym-state-disabled", descriptor.disabled === true ? "true" : "false");
        root.style.setProperty("--studio-color-picker-value", descriptor.value);
        root.style.setProperty("--studio-color-picker-alpha", String(descriptor.alpha));
        root.style.setProperty("--studio-color-picker-rgba", rgba);
        preview.style.backgroundColor = rgba;
        preview.setAttribute("aria-hidden", "true");
        value.textContent = descriptor.value;
        alphaValue.textContent = formatColorPickerAlpha(descriptor.alpha);
        alphaValue.setAttribute("aria-hidden", "true");

        if (label instanceof Element) {
            label.textContent = descriptor.label;
            label.setAttribute("data-ym-state-empty", descriptor.label === "" ? "true" : "false");
        }
    }
}
