// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Component from "../../src/components/Component.js";
import ModalDialog from "../../src/components/ModalDialog.js";
import {
    MODAL_DIALOG_CLOSE,
    MODAL_DIALOG_OPEN,
    MODAL_DIALOG_SELECT_CONTENT,
    MODAL_DIALOG_SET_CONTENT,
    MODAL_DIALOG_TRIGGER_ACTION
} from "../../src/components/ModalDialogIntentNames.js";
import {
    normalizeModalDialogActions
} from "../../src/components/ModalDialogModel.js";
import ModalDialogTransportAdapter from "../../src/components/transport/ModalDialogTransportAdapter.js";
import {SET_PLUGIN_ACCEPTING_MESSAGES} from "../../src/bus/PluginRuntimeMessageNames.js";
import $ from "../../src/utils/DOMUtils.js";
import {createContainerUiStub} from "../support/componentUiStubs.js";

class ChildPanel extends Component {

    constructor() {
        super();
        this.name = "ChildPanel";
        this.setUI(createContainerUiStub());
        let element = document.createElement("div");
        element.id = this.getId();
        element.setAttribute("data-test-role", "child-panel");
        this.element = element;
        this.html = $(element);
    }

    transform() {
    }
}

function getRoot(dialog) {
    return dialog.getHtml().get();
}

function appendDialog(dialog) {
    document.body.append(getRoot(dialog));
    dialog.insertToDocument();
}

describe("ModalDialog", () => {

    it("opens with content, renders actions and closes through an action", () => {
        let dialog = new ModalDialog({
            title: "Settings",
            message: "Configure project",
            variant: "info",
            size: "large",
            actions: [{
                id: "apply",
                label: "Apply",
                kind: "primary"
            }]
        });
        let actions = [];
        dialog.addPropertyChangeListener({
            firePropertyChange(event) {
                if (event.getPropertyName() === "MODAL_DIALOG_ACTION_TRIGGERED") {
                    actions.push(event.getNewValue());
                }
            }
        });

        appendDialog(dialog);
        expect(dialog.isOpen()).toBe(false);
        expect(getRoot(dialog).getAttribute("data-ym-state-open")).toBe("false");

        expect(dialog.open()).toBe(true);
        expect(getRoot(dialog).getAttribute("data-ym-state-open")).toBe("true");
        expect(getRoot(dialog).getAttribute("data-ym-modal-variant")).toBe("info");
        expect(getRoot(dialog).getAttribute("data-ym-modal-size")).toBe("large");
        expect(getRoot(dialog).querySelector('[data-ym-role="modal-title"]').textContent).toBe("Settings");
        expect(getRoot(dialog).querySelector('[data-ym-role="modal-message"]').textContent).toBe("Configure project");

        let actionButton = getRoot(dialog).querySelector('[data-ym-modal-action-id="apply"]');
        expect(actionButton).toBeInstanceOf(HTMLButtonElement);
        actionButton.dispatchEvent(new MouseEvent("click", {
            bubbles: true,
            cancelable: true
        }));

        expect(actions).toHaveLength(1);
        expect(actions[0]).toMatchObject({
            id: "apply",
            label: "Apply",
            kind: "primary"
        });
        expect(dialog.isOpen()).toBe(false);

        let root = getRoot(dialog);
        dialog.removeFromDocument();
        root.remove();
    });

    it("keeps custom child components in the content role", () => {
        let dialog = new ModalDialog();
        let child = new ChildPanel();

        dialog.insertChild(child, "content");

        let content = getRoot(dialog).querySelector('[data-ym-role="modal-content"]');
        expect(content.querySelector('[data-test-role="child-panel"]')).toBe(child.element);
        expect(dialog.toConfig()).toMatchObject({
            component: "ModalDialog",
            children: [{
                component: "ChildPanel",
                role: "content"
            }]
        });
    });

    it("selects one active content component by stable runtime instance id", () => {
        let dialog = new ModalDialog();
        let general = new ChildPanel();
        let advanced = new ChildPanel();
        general.setRuntimeContract({
            pluginId: "SettingsPanel",
            instanceId: "settingsGeneral"
        });
        advanced.setRuntimeContract({
            pluginId: "SettingsPanel",
            instanceId: "settingsAdvanced"
        });

        dialog.insertChild(general, "content");
        dialog.insertChild(advanced, "content");

        expect(general.isVisible()).toBe(true);
        expect(advanced.isVisible()).toBe(true);
        expect(dialog.selectContent("SettingsPanel")).toBe(false);
        expect(dialog.selectContent("settingsAdvanced")).toBe(true);
        expect(dialog.getActiveContentId()).toBe("settingsAdvanced");
        expect(dialog.getActiveContentComponent()).toBe(advanced);
        expect(general.isVisible()).toBe(false);
        expect(advanced.isVisible()).toBe(true);
        expect(dialog.getContentDescriptors()).toEqual([
            expect.objectContaining({
                contentId: "settingsGeneral",
                active: false
            }),
            expect.objectContaining({
                contentId: "settingsAdvanced",
                active: true
            })
        ]);
        expect(dialog.toConfig().state).toMatchObject({
            activeContentId: "settingsAdvanced"
        });

        expect(dialog.clearActiveContent()).toBe(true);
        expect(dialog.getActiveContentId()).toBe(null);
        expect(general.isVisible()).toBe(true);
        expect(advanced.isVisible()).toBe(true);
    });

    it("sends canonical runtime-targeted commands from request API", () => {
        let dialog = new ModalDialog();
        let sent = [];
        dialog.setRuntimeContract({
            pluginId: "ModalDialog",
            instanceId: "settingsDialog",
            room: "workspace.dialogs"
        });
        dialog.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(dialog.requestOpen({
            title: "Error",
            variant: "error"
        })).toBe(true);
        expect(sent).toHaveLength(1);
        expect(sent[0].body).toMatchObject({
            name: MODAL_DIALOG_OPEN,
            family: "command",
            room: "workspace.dialogs",
            meta: {
                title: "Error",
                variant: "error",
                target: {
                    pluginId: "ModalDialog",
                    instanceId: "settingsDialog"
                }
            }
        });

        expect(dialog.requestSelectContent("settingsAdvanced")).toBe(true);
        expect(sent).toHaveLength(2);
        expect(sent[1].body).toMatchObject({
            name: MODAL_DIALOG_SELECT_CONTENT,
            family: "command",
            room: "workspace.dialogs",
            meta: {
                contentId: "settingsAdvanced",
                target: {
                    pluginId: "ModalDialog",
                    instanceId: "settingsDialog"
                }
            }
        });
    });

    it("accepts open, set-content, select-content, trigger-action and close through transport adapter", () => {
        let dialog = new ModalDialog({
            actions: [{
                id: "keep-open",
                label: "Keep open",
                closeOnAction: false
            }]
        });
        let general = new ChildPanel();
        let advanced = new ChildPanel();
        general.setRuntimeContract({
            pluginId: "SettingsPanel",
            instanceId: "settingsGeneral"
        });
        advanced.setRuntimeContract({
            pluginId: "SettingsPanel",
            instanceId: "settingsAdvanced"
        });
        dialog.insertChild(general, "content");
        dialog.insertChild(advanced, "content");
        let adapter = new ModalDialogTransportAdapter(dialog);

        expect(adapter.getTransportMessageDescriptors().accept).toHaveProperty(MODAL_DIALOG_OPEN);
        expect(adapter.getTransportHandlers().accept).toHaveProperty(MODAL_DIALOG_SET_CONTENT);
        expect(adapter.getTransportHandlers().accept).toHaveProperty(MODAL_DIALOG_SELECT_CONTENT);
        expect(adapter.acceptOpen({
            meta: {
                title: "Problem",
                message: "Something failed",
                variant: "error",
                activeContentId: "settingsGeneral"
            }
        })).toBe(true);
        expect(dialog.isOpen()).toBe(true);
        expect(dialog.getTitle()).toBe("Problem");
        expect(dialog.getVariant()).toBe("error");
        expect(dialog.getActiveContentComponent()).toBe(general);
        expect(general.isVisible()).toBe(true);
        expect(advanced.isVisible()).toBe(false);

        expect(adapter.acceptSetContent({
            meta: {
                title: "Updated",
                actions: [{
                    id: "close",
                    label: "Close"
                }]
            }
        })).toBe(true);
        expect(dialog.getTitle()).toBe("Updated");

        expect(adapter.acceptSelectContent({
            meta: {
                contentId: "settingsAdvanced"
            }
        })).toBe(true);
        expect(dialog.getActiveContentComponent()).toBe(advanced);
        expect(general.isVisible()).toBe(false);
        expect(advanced.isVisible()).toBe(true);

        expect(adapter.acceptTriggerAction({
            meta: {
                actionId: "close"
            }
        })).toBe(true);
        expect(dialog.isOpen()).toBe(false);

        dialog.open();
        expect(adapter.acceptClose({meta: {}})).toBe(true);
        expect(dialog.isOpen()).toBe(false);
    });

    it("keeps transport accepting open commands while visually closed", () => {
        let dialog = new ModalDialog();
        let sender = {
            sendMessage: vi.fn()
        };
        dialog.setRuntimeContract({
            pluginId: "ModalDialog",
            instanceId: "settingsDialog",
            room: "workspace.dialogs"
        });
        let adapter = new ModalDialogTransportAdapter(dialog);
        adapter.setSender(sender);

        expect(adapter.getDefaultRuntimeProfile()).toBe("panel-docked");
        expect(adapter.getSupportedRuntimeProfiles()).toEqual(["panel-docked"]);

        appendDialog(dialog);
        expect(dialog.isOpen()).toBe(false);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: SET_PLUGIN_ACCEPTING_MESSAGES,
                family: "lifecycle-policy",
                room: "platform.lifecycle",
                meta: {
                    state: true,
                    target: {
                        pluginId: "ModalDialog",
                        instanceId: "settingsDialog"
                    }
                },
                priority: 1
            }
        });

        sender.sendMessage.mockClear();
        dialog.open();
        dialog.close();
        expect(dialog.isOpen()).toBe(false);
        expect(sender.sendMessage).not.toHaveBeenCalledWith(expect.objectContaining({
            body: expect.objectContaining({
                name: SET_PLUGIN_ACCEPTING_MESSAGES,
                meta: expect.objectContaining({
                    state: false
                })
            })
        }));

        let root = getRoot(dialog);
        dialog.removeFromDocument();
        root.remove();
    });

    it("normalizes action descriptors predictably", () => {
        expect(normalizeModalDialogActions(["ok", {
            id: "delete",
            kind: "danger",
            closeOnAction: false,
            disabled: true
        }])).toEqual([{
            id: "ok",
            label: "ok",
            kind: "secondary",
            closeOnAction: true
        }, {
            id: "delete",
            label: "delete",
            kind: "danger",
            closeOnAction: false,
            disabled: true
        }]);

        expect(() => normalizeModalDialogActions(["same", "same"])).toThrow(/must be unique/);
    });

    it("closes from backdrop, escape and close trigger when enabled", () => {
        let dialog = new ModalDialog({
            actions: []
        });
        appendDialog(dialog);
        dialog.open();

        getRoot(dialog)
            .querySelector('[data-ym-role="modal-backdrop"]')
            .dispatchEvent(new MouseEvent("click", {
                bubbles: true,
                cancelable: true
            }));
        expect(dialog.isOpen()).toBe(false);

        dialog.open();
        document.dispatchEvent(new KeyboardEvent("keydown", {
            key: "Escape",
            bubbles: true,
            cancelable: true
        }));
        expect(dialog.isOpen()).toBe(false);

        dialog.open();
        getRoot(dialog)
            .querySelector('[data-ym-role="modal-close-trigger"]')
            .dispatchEvent(new MouseEvent("click", {
                bubbles: true,
                cancelable: true
            }));
        expect(dialog.isOpen()).toBe(false);

        let root = getRoot(dialog);
        dialog.removeFromDocument();
        root.remove();
    });

    it("can disable backdrop and escape closing", () => {
        let dialog = new ModalDialog({
            closeOnBackdrop: false,
            closeOnEscape: false
        });
        appendDialog(dialog);
        dialog.open();

        getRoot(dialog)
            .querySelector('[data-ym-role="modal-backdrop"]')
            .dispatchEvent(new MouseEvent("click", {
                bubbles: true,
                cancelable: true
            }));
        document.dispatchEvent(new KeyboardEvent("keydown", {
            key: "Escape",
            bubbles: true,
            cancelable: true
        }));

        expect(dialog.isOpen()).toBe(true);

        let root = getRoot(dialog);
        dialog.removeFromDocument();
        root.remove();
    });
});
