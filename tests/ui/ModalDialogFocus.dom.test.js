// @vitest-environment jsdom

import {afterEach, describe, expect, it} from "vitest";
import ModalDialog from "../../src/components/ModalDialog.js";
import MenuBar from "../../src/components/MenuBar.js";
import TopBar from "../../src/components/TopBar.js";

let dialogs = [];

function mount(dialog = new ModalDialog({actions: ["ok", "cancel"]})) {
    dialogs.push(dialog);
    document.body.append(dialog.getHtml().get());
    dialog.insertToDocument();
    return dialog;
}

function key(key, shiftKey = false) {
    let event = new KeyboardEvent("keydown", {key, shiftKey, bubbles: true, cancelable: true});
    document.activeElement.dispatchEvent(event);
    return event;
}

function opener() {
    let button = document.createElement("button");
    document.body.append(button);
    button.focus();
    return button;
}

afterEach(() => {
    for (let dialog of dialogs.reverse()) {
        let root = dialog.getHtml()?.get();
        if (dialog.isDocumentInserted()) {
            dialog.removeFromDocument();
        }
        root?.remove();
    }
    dialogs = [];
    document.body.innerHTML = "";
});

describe("modal keyboard isolation", () => {
    it("releases focus while an ancestor is hidden and resumes an open dialog when shown", () => {
        let button = opener(), parent = new TopBar(), dialog = new ModalDialog();
        parent.add(dialog); mount(parent); dialog.open();
        expect(dialog.getHtml().get().contains(document.activeElement)).toBe(true);

        parent.setVisible(false);

        expect(dialog.isOpen()).toBe(true);
        expect(dialog.isUiAvailable()).toBe(false);
        expect(document.activeElement).toBe(button);
        expect(key("Tab").defaultPrevented).toBe(false);
        expect(key("Escape").defaultPrevented).toBe(false);
        expect(dialog.isOpen()).toBe(true);
        parent.setVisible(true);
        expect(dialog.getHtml().get().contains(document.activeElement)).toBe(true);
        dialog.close();
        expect(document.activeElement).toBe(button);
    });

    it("does not take focus when an initially open dialog is mounted under a hidden parent", () => {
        let button = opener(), parent = new TopBar(), dialog = new ModalDialog({open: true});
        parent.add(dialog); parent.setVisible(false); mount(parent);
        expect(dialog.isOpen()).toBe(true);
        expect(document.activeElement).toBe(button);
        expect(key("Tab").defaultPrevented).toBe(false);
        parent.setVisible(true);
        expect(dialog.getHtml().get().contains(document.activeElement)).toBe(true);
    });

    it("releases and restores nested retained dialogs when their common ancestor is hidden", () => {
        let button = opener(), parent = new TopBar();
        let outer = new ModalDialog(), inner = new ModalDialog();
        outer.add(inner); parent.add(outer); mount(parent);
        outer.open(); inner.open();
        expect(inner.getHtml().get().contains(document.activeElement)).toBe(true);

        parent.setVisible(false);

        expect(outer.isOpen()).toBe(true);
        expect(inner.isOpen()).toBe(true);
        expect(document.activeElement).toBe(button);
        expect(key("Tab").defaultPrevented).toBe(false);
        parent.setVisible(true);
        expect(inner.getHtml().get().contains(document.activeElement)).toBe(true);
        inner.close();
        expect(outer.getHtml().get().contains(document.activeElement)).toBe(true);
        outer.close();
        expect(document.activeElement).toBe(button);
    });

    it("reactivates a retained child dialog after its parent dialog reopens", () => {
        let button = opener(), outer = new ModalDialog(), inner = new ModalDialog();
        outer.add(inner); mount(outer); outer.open(); inner.open();
        outer.close();
        expect(inner.isOpen()).toBe(true);
        expect(document.activeElement).toBe(button);

        outer.open();

        expect(inner.getHtml().get().contains(document.activeElement)).toBe(true);
        inner.close(); outer.close();
        expect(document.activeElement).toBe(button);
    });

    it("keeps close and action clicks within the nested dialog that owns them", () => {
        let outer = new ModalDialog({actions: ["ok"]});
        let inner = new ModalDialog({actions: ["ok"]});
        outer.insertChild(inner, "content");
        mount(outer);
        outer.open(); inner.open();
        inner.getHtml().get().querySelector('[data-ym-role="modal-close-trigger"]').click();
        expect(inner.isOpen()).toBe(false);
        expect(outer.isOpen()).toBe(true);

        let actions = [];
        for (let [name, dialog] of [["outer", outer], ["inner", inner]]) {
            dialog.addPropertyChangeListener({firePropertyChange: () => actions.push(name)}, "MODAL_DIALOG_ACTION_TRIGGERED");
        }
        inner.open();
        inner.getHtml().get().querySelector('[data-ym-modal-action-id="ok"]').click();
        expect(inner.isOpen()).toBe(false);
        expect(outer.isOpen()).toBe(true);
        expect(actions).toEqual(["inner"]);
    });

    it("focuses the dialog, wraps Tab, rejects outside focus and restores the opener", () => {
        let button = opener();
        let dialog = mount();
        let root = dialog.getHtml().get();
        dialog.open();
        let first = root.querySelector('[data-ym-role="modal-close-trigger"]');
        let last = root.querySelector('[data-ym-modal-action-id="cancel"]');

        expect(document.activeElement).toBe(first);
        expect(key("Tab", true).defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(last);
        expect(key("Tab").defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(first);
        button.focus();
        expect(root.contains(document.activeElement)).toBe(true);

        dialog.close();
        expect(document.activeElement).toBe(button);
    });

    it("routes Escape to only the top dialog and restores focus through nested dialogs", () => {
        let button = opener();
        let outer = mount();
        let inner = mount();
        outer.open();
        let outerAction = outer.getHtml().get().querySelector('[data-ym-modal-action-id="ok"]');
        outerAction.focus();
        inner.open();

        key("Escape");
        expect(inner.isOpen()).toBe(false);
        expect(outer.isOpen()).toBe(true);
        expect(document.activeElement).toBe(outerAction);
        key("Escape");
        expect(outer.isOpen()).toBe(false);
        expect(document.activeElement).toBe(button);
    });

    it("isolates an initially open dialog, preserves action focus on updates and releases it on unmount", () => {
        let button = opener();
        let dialog = mount(new ModalDialog({open: true, actions: ["ok", "cancel"]}));
        let root = dialog.getHtml().get();
        expect(root.contains(document.activeElement)).toBe(true);
        root.querySelector('[data-ym-modal-action-id="cancel"]').focus();
        dialog.setTitle("Updated");
        expect(document.activeElement.getAttribute("data-ym-modal-action-id")).toBe("cancel");

        root.remove();
        dialog.removeFromDocument();
        expect(document.activeElement).toBe(button);
        button.focus();
        expect(document.activeElement).toBe(button);
    });

    it("restores the original opener when a lower dialog closes before the top dialog", () => {
        let button = opener();
        let outer = mount();
        let inner = mount();
        outer.open();
        inner.open();
        outer.close();
        expect(inner.getHtml().get().contains(document.activeElement)).toBe(true);
        inner.close();
        expect(document.activeElement).toBe(button);
    });

    it("allows an owned popup rendered outside the dialog and lets it consume Escape first", () => {
        let button = opener();
        let dialog = new ModalDialog();
        let bar = new MenuBar();
        bar.createMenuItems({menus: [{path: "Options/Choice", command: "choose"}]});
        dialog.insertChild(bar, "content");
        mount(dialog);
        dialog.open();
        let owner = bar.getMenuEntryByPath("Options");
        document.getElementById(owner.getId()).focus();
        key("ArrowDown");
        let popupItem = document.getElementById(bar.getMenuEntryByPath("Options/Choice").getId());
        expect(dialog.getHtml().get().contains(popupItem)).toBe(false);
        expect(document.activeElement).toBe(popupItem);
        key("Escape");
        expect(bar.hasSelection()).toBe(false);
        expect(dialog.isOpen()).toBe(true);
        key("Escape");
        expect(dialog.isOpen()).toBe(false);
        expect(document.activeElement).toBe(button);

        dialog.open();
        document.getElementById(owner.getId()).focus();
        key("ArrowDown");
        dialog.close();
        expect(bar.hasSelection()).toBe(false);
        expect(owner.getMenu().isVisible()).toBe(false);
        expect(document.activeElement).toBe(button);
    });
});
