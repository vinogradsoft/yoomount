import ActiveDocumentMenuBinder from "../components/ActiveDocumentMenuBinder";
import {createActiveDocumentMenuContributions} from "../components/ActiveDocumentMenuDefaults";
import MenuBar from "../components/MenuBar";
import TabbedPane from "../components/TabbedPane";
import TemplateHtmlSessionModule, {TEMPLATE_HTML_MODULE_TYPE} from "../components/TemplateHtmlSessionModule";
import WorkspaceDocumentSessionModule, {WORKSPACE_DOCUMENT_MODULE_TYPE} from "../components/WorkspaceDocumentSessionModule";

function normalizeFrame(frame) {
    return frame != null && typeof frame.getComponents === "function" ? frame : null;
}

export default class BuiltinDocumentWorkbenchInstaller {

    constructor({frame = null} = {}) {
        this.frame = null;
        this.installed = false;
        this.tabbedPane = null;
        this.menuBar = null;
        this.menuBinder = new ActiveDocumentMenuBinder();
        this.workspaceDocumentModule = new WorkspaceDocumentSessionModule();
        this.templateHtmlModule = new TemplateHtmlSessionModule();
        this.ownedModuleTypes = new Set();
        this.defaultMenuContributionKeys = [];
        this.setFrame(frame);
    }

    setFrame(frame) {
        let normalizedFrame = normalizeFrame(frame);
        if (this.frame === normalizedFrame) {
            return;
        }

        if (this.installed) {
            this.uninstall();
        }

        this.frame = normalizedFrame;
    }

    getFrame() {
        return this.frame;
    }

    install({frame = null} = {}) {
        let targetFrame = normalizeFrame(frame) || this.getFrame();
        if (targetFrame == null) {
            return false;
        }

        if (this.installed) {
            this.uninstall();
        }

        let hosts = this.discoverHosts(targetFrame);
        if (hosts.tabbedPane == null) {
            this.frame = targetFrame;
            return false;
        }

        this.frame = targetFrame;
        this.tabbedPane = hosts.tabbedPane;
        this.menuBar = hosts.menuBar;

        this.ensureBuiltinModule(WORKSPACE_DOCUMENT_MODULE_TYPE, this.workspaceDocumentModule);
        this.ensureBuiltinModule(TEMPLATE_HTML_MODULE_TYPE, this.templateHtmlModule);

        if (this.menuBar != null) {
            this.ensureDefaultMenuContributions();
            this.menuBinder.setTabbedPane(this.tabbedPane);
            this.menuBinder.setMenuBar(this.menuBar);
            this.menuBinder.install();
        }

        this.installed = true;
        return true;
    }

    uninstall() {
        if (!this.installed) {
            return false;
        }

        this.menuBinder.uninstall();
        this.unregisterDefaultMenuContributions();
        this.unregisterOwnedModules();
        this.tabbedPane = null;
        this.menuBar = null;
        this.installed = false;
        return true;
    }

    getTabbedPane() {
        return this.tabbedPane;
    }

    getMenuBar() {
        return this.menuBar;
    }

    ensureBuiltinModule(documentType, module) {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null || typeof tabbedPane.getDocumentTypeModule !== "function") {
            return false;
        }

        let current = tabbedPane.getDocumentTypeModule(documentType);
        if (current === module) {
            return true;
        }

        if (current != null) {
            return false;
        }

        let registered = tabbedPane.registerDocumentTypeModule(documentType, module);
        if (registered) {
            this.ownedModuleTypes.add(documentType);
        }
        return registered;
    }

    unregisterOwnedModules() {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null || typeof tabbedPane.unregisterDocumentTypeModule !== "function") {
            this.ownedModuleTypes.clear();
            return;
        }

        let ownedTypes = Array.from(this.ownedModuleTypes.values());
        for (let i = 0; i < ownedTypes.length; i++) {
            let documentType = ownedTypes[i];
            let current = typeof tabbedPane.getDocumentTypeModule === "function"
                ? tabbedPane.getDocumentTypeModule(documentType)
                : null;
            let ownedModule = this.getOwnedModule(documentType);
            if (current === ownedModule) {
                tabbedPane.unregisterDocumentTypeModule(documentType);
            }
        }

        this.ownedModuleTypes.clear();
    }

    getOwnedModule(documentType) {
        if (documentType === WORKSPACE_DOCUMENT_MODULE_TYPE) {
            return this.workspaceDocumentModule;
        }
        if (documentType === TEMPLATE_HTML_MODULE_TYPE) {
            return this.templateHtmlModule;
        }
        return null;
    }

    ensureDefaultMenuContributions() {
        if (this.defaultMenuContributionKeys.length > 0) {
            return;
        }

        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null || typeof tabbedPane.registerDefaultContribution !== "function") {
            return;
        }

        let descriptors = createActiveDocumentMenuContributions();
        for (let i = 0; i < descriptors.length; i++) {
            let key = tabbedPane.registerDefaultContribution(descriptors[i]);
            if (typeof key === "string" && key.length > 0) {
                this.defaultMenuContributionKeys.push(key);
            }
        }
    }

    unregisterDefaultMenuContributions() {
        let tabbedPane = this.getTabbedPane();
        if (tabbedPane == null || typeof tabbedPane.unregisterContribution !== "function") {
            this.defaultMenuContributionKeys = [];
            return;
        }

        for (let i = 0; i < this.defaultMenuContributionKeys.length; i++) {
            tabbedPane.unregisterContribution(this.defaultMenuContributionKeys[i]);
        }

        this.defaultMenuContributionKeys = [];
    }

    discoverHosts(frame) {
        let components = [];
        this.collectComponents(frame, components);

        let tabbedPane = null;
        let menuBar = null;
        for (let i = 0; i < components.length; i++) {
            let component = components[i];
            if (tabbedPane == null && component instanceof TabbedPane) {
                tabbedPane = component;
            }
            if (menuBar == null && component instanceof MenuBar) {
                menuBar = component;
            }
            if (tabbedPane != null && menuBar != null) {
                break;
            }
        }

        return {
            tabbedPane: tabbedPane,
            menuBar: menuBar
        };
    }

    collectComponents(component, output) {
        if (component == null) {
            return;
        }

        output.push(component);

        if (typeof component.getComponents !== "function") {
            return;
        }

        let children = component.getComponents();
        if (!Array.isArray(children)) {
            return;
        }

        for (let i = 0; i < children.length; i++) {
            this.collectComponents(children[i], output);
        }
    }
}
