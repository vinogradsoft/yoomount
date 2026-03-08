import {
    startDefaultYoomountApp
} from "./bootstrap/YoomountCompositionRoot";
import TabbedPane from "./components/TabbedPane";

function findFirstTabbedPane(component) {
    if (component == null || typeof component !== "object") {
        return null;
    }

    if (component instanceof TabbedPane) {
        return component;
    }

    if (typeof component.getComponents !== "function") {
        return null;
    }

    let children = component.getComponents();
    if (!Array.isArray(children) || children.length === 0) {
        return null;
    }

    for (let i = 0; i < children.length; i++) {
        let resolved = findFirstTabbedPane(children[i]);
        if (resolved != null) {
            return resolved;
        }
    }

    return null;
}

function seedDefaultTabbedPane(appState) {
    let frame = appState != null ? appState.frame : null;
    let tabbedPane = findFirstTabbedPane(frame);
    if (tabbedPane == null || typeof tabbedPane.openTab !== "function") {
        return appState;
    }

    let tabCount = typeof tabbedPane.getTabDescriptors === "function"
        ? tabbedPane.getTabDescriptors().length
        : 0;
    if (tabCount > 0) {
        return appState;
    }

    tabbedPane.openTab({options: {title: "Welcome"}});
    tabbedPane.openTab({options: {title: "Document"}});
    tabbedPane.openTab({options: {title: "Document1"}});
    return appState;
}

if (typeof window !== "undefined") {
    window.addEventListener("load", function () {
        startDefaultYoomountApp().then(seedDefaultTabbedPane);
    });
}
