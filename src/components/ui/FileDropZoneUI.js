import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/file-drop-zone-container.html";
import {createRoleTemplate} from "./RoleTemplate";
import FileDropZoneDropProgram from "../../dnd2/FileDropZoneDropProgram";
import {
    FILE_DROP_ZONE_REJECT_EMPTY,
    FILE_DROP_ZONE_REJECT_MULTIPLE,
    FILE_DROP_ZONE_REJECT_SIZE,
    FILE_DROP_ZONE_REJECT_TYPE
} from "../FileDropZoneModel";

const FILE_DROP_ZONE_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        surface: '[data-ym-role="file-drop-zone-surface"]',
        input: '[data-ym-role="file-drop-zone-input"]',
        body: '[data-ym-role="file-drop-zone-body"]',
        title: '[data-ym-role="file-drop-zone-title"]',
        trigger: '[data-ym-role="file-drop-zone-trigger"]',
        status: '[data-ym-role="file-drop-zone-status"]',
        files: '[data-ym-role="file-drop-zone-files"]'
    },
    defaultRole: "surface",
    requiredRoles: [
        "file-drop-zone-root",
        "file-drop-zone-surface",
        "file-drop-zone-input",
        "file-drop-zone-body",
        "file-drop-zone-title",
        "file-drop-zone-trigger",
        "file-drop-zone-status",
        "file-drop-zone-files"
    ]
});

const FILE_DROP_ZONE_UI_LISTENERS = new WeakMap();

function clearElement(element) {
    while (element.firstChild != null) {
        element.removeChild(element.firstChild);
    }
}

function createFileLabel(descriptor = null) {
    if (descriptor == null) {
        return "";
    }
    let size = Number.isFinite(descriptor.size)
        ? " (" + descriptor.size + " B)"
        : "";
    return descriptor.name + size;
}

function resolveStatusText(component) {
    let state = component.getDragState();
    if (state === "over") {
        return "Release to drop";
    }
    if (state === "dropped") {
        let count = component.getDroppedFileDescriptors().length;
        return count === 1 ? "1 file selected" : count + " files selected";
    }
    if (state === "rejected") {
        let reason = component.getRejectReason();
        if (reason === FILE_DROP_ZONE_REJECT_MULTIPLE) {
            return "Only one file is allowed";
        }
        if (reason === FILE_DROP_ZONE_REJECT_SIZE) {
            return "File is too large";
        }
        if (reason === FILE_DROP_ZONE_REJECT_TYPE) {
            return "File type is not accepted";
        }
        if (reason === FILE_DROP_ZONE_REJECT_EMPTY) {
            return "No files in drop";
        }
        return "Drop is not accepted";
    }
    return "Drop files here";
}

var ui = null;

export default class FileDropZoneUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new FileDropZoneUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return FILE_DROP_ZONE_ROLE_TEMPLATE;
    }

    createHtml(component) {
        super.createHtml(component);
        component.setDropZoneProgram("files", new FileDropZoneDropProgram());
    }

    installDomListeners(component) {
        this.uninstallDomListeners(component);

        let root = this.resolveElement(component);
        let input = this.resolveRoleTarget(component, "input");
        let trigger = this.resolveRoleTarget(component, "trigger");
        if (!(root instanceof Element) || !(input instanceof HTMLInputElement) || !(trigger instanceof Element)) {
            return;
        }

        let clickHandler = (event) => {
            event.preventDefault();
            input.click();
        };
        let changeHandler = () => {
            component.requestDropFiles(input.files, "input");
            input.value = "";
        };

        trigger.addEventListener("click", clickHandler);
        input.addEventListener("change", changeHandler);
        FILE_DROP_ZONE_UI_LISTENERS.set(component, {
            trigger,
            input,
            clickHandler,
            changeHandler
        });
    }

    uninstallDomListeners(component) {
        let entry = FILE_DROP_ZONE_UI_LISTENERS.get(component);
        if (entry == null) {
            return;
        }

        entry.trigger.removeEventListener("click", entry.clickHandler);
        entry.input.removeEventListener("change", entry.changeHandler);
        FILE_DROP_ZONE_UI_LISTENERS.delete(component);
    }

    transform(component) {
        let root = this.resolveElement(component);
        let input = this.resolveRoleTarget(component, "input");
        let title = this.resolveRoleTarget(component, "title");
        let trigger = this.resolveRoleTarget(component, "trigger");
        let status = this.resolveRoleTarget(component, "status");
        let files = this.resolveRoleTarget(component, "files");
        if (!(root instanceof Element)
            || !(input instanceof HTMLInputElement)
            || !(title instanceof Element)
            || !(trigger instanceof Element)
            || !(status instanceof Element)
            || !(files instanceof Element)) {
            return;
        }

        let state = component.getDragState();
        root.setAttribute("data-ym-state", state);
        let rejectReason = component.getRejectReason();
        if (rejectReason != null) {
            root.setAttribute("data-ym-reject-reason", rejectReason);
        } else {
            root.removeAttribute("data-ym-reject-reason");
        }

        let accept = component.getAccept();
        input.multiple = component.isMultiple();
        input.accept = accept.join(",");

        title.textContent = "Files";
        trigger.textContent = "Choose";
        status.textContent = resolveStatusText(component);
        this.renderFiles(component, files);
    }

    renderFiles(component, containerElement) {
        let documentRef = containerElement.ownerDocument || document;
        let descriptors = component.getDroppedFileDescriptors();
        let fragment = documentRef.createDocumentFragment();

        for (let i = 0; i < descriptors.length; i++) {
            let item = documentRef.createElement("div");
            item.className = "studio-file-drop-zone__file";
            item.setAttribute("data-ym-role", "file-drop-zone-file");
            item.textContent = createFileLabel(descriptors[i]);
            fragment.appendChild(item);
        }

        clearElement(containerElement);
        containerElement.appendChild(fragment);
    }

}
