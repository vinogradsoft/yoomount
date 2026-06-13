import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/color-picker-container.html";
import {createRoleTemplate} from "./RoleTemplate";

const COLOR_PICKER_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        label: '[data-ym-role="color-picker-label"]',
        input: '[data-ym-role="color-picker-input"]',
        preview: '[data-ym-role="color-picker-preview"]',
        value: '[data-ym-role="color-picker-value"]'
    },
    defaultRole: "input",
    requiredRoles: ["color-picker-root", "color-picker-input", "color-picker-preview", "color-picker-value"]
});

const COLOR_PICKER_UI_LISTENERS = new WeakMap();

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
        if (!(input instanceof HTMLInputElement)) {
            return;
        }

        let inputHandler = () => {
            if (typeof component.requestSetValue === "function") {
                component.requestSetValue(input.value);
            }
        };
        input.addEventListener("input", inputHandler);
        input.addEventListener("change", inputHandler);
        COLOR_PICKER_UI_LISTENERS.set(component, {
            input: input,
            inputHandler: inputHandler
        });
    }

    uninstallDomListeners(component) {
        let entry = COLOR_PICKER_UI_LISTENERS.get(component);
        if (entry == null) {
            return;
        }

        entry.input.removeEventListener("input", entry.inputHandler);
        entry.input.removeEventListener("change", entry.inputHandler);
        COLOR_PICKER_UI_LISTENERS.delete(component);
    }

    transform(component) {
        let root = this.resolveElement(component);
        let label = this.resolveRoleTarget(component, "label");
        let input = this.resolveRoleTarget(component, "input");
        let preview = this.resolveRoleTarget(component, "preview");
        let value = this.resolveRoleTarget(component, "value");
        if (!(root instanceof Element)
            || !(input instanceof HTMLInputElement)
            || !(preview instanceof Element)
            || !(value instanceof Element)) {
            return;
        }

        let descriptor = typeof component.getValueDescriptor === "function"
            ? component.getValueDescriptor()
            : {
                value: "#000000",
                label: "",
                disabled: false
            };

        input.type = "color";
        input.value = descriptor.value;
        input.disabled = descriptor.disabled === true;
        input.setAttribute("aria-label", descriptor.label || "Color");

        root.setAttribute("data-ym-state-disabled", descriptor.disabled === true ? "true" : "false");
        root.style.setProperty("--studio-color-picker-value", descriptor.value);
        preview.style.backgroundColor = descriptor.value;
        preview.setAttribute("aria-hidden", "true");
        value.textContent = descriptor.value;

        if (label instanceof Element) {
            label.textContent = descriptor.label;
            label.setAttribute("data-ym-state-empty", descriptor.label === "" ? "true" : "false");
        }
    }
}
