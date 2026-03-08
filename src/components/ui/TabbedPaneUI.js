import ComponentUI from "./ComponentUI";
import SelectedInstrumentsModel from "../SelectedInstrumentsModel";
import container from "../html/tabbed-pane-container.html";
import TabContainer from "../TabContainer";
import {assertRequiredRoles} from "./RoleContract";
import {
    SET_PLUGIN_ACCEPTING_MESSAGES,
    SET_PLUGIN_SUBSCRIPTIONS_ENABLED
} from "../../bus/PluginRuntimeMessageNames";
import $ from "../../utils/DOMUtils.js";
import {traceLifecycleLocal} from "../../bus/BusTrace";

export default class TabbedPaneUI extends ComponentUI {

    constructor(component) {
        super();
        this.tabbedPane = component;
        this.panelPluginHandler = new TabbedPluginHandler();
    }

    static createUi(component) {
        return new TabbedPaneUI(component);
    }

    createHtml(component) {
        component.html = $(container).attr("id", component.getId());
        assertRequiredRoles("TabbedPane", component.html, [
            "tabs-container",
            "workspace-container"
        ]);
    }

    ensureTabContainerHtml(component, tabContainer) {
        if (component == null || tabContainer == null) {
            return false;
        }
        if (typeof component.getHtml !== "function" || typeof tabContainer.getHtml !== "function") {
            return false;
        }

        let root = component.getHtml();
        if (root == null || typeof root.find !== "function") {
            return false;
        }

        let tabContainerId = typeof tabContainer.getId === "function" ? tabContainer.getId() : null;
        if (typeof tabContainerId === "string" && tabContainerId.length > 0) {
            let existing = root.find("#" + tabContainerId);
            if (existing != null) {
                return true;
            }
        }

        let host = root.find('[data-ym-role="tabs-container"]');
        let tabContainerHtml = tabContainer.getHtml();
        if (host == null || tabContainerHtml == null || typeof host.append !== "function") {
            return false;
        }

        host.append(tabContainerHtml);
        return true;
    }

    createModel() {
        return new SelectedInstrumentsModel();
    }

    installModels(component) {
        let selectedModel = component.getSelectedModel();
        if (selectedModel == null) {
            selectedModel = this.createModel(component);
            component.setSelectedModel(selectedModel);
        }

        if (selectedModel != null && typeof selectedModel.addStateChangedListener === "function") {
            selectedModel.addStateChangedListener(this);
        }
    }

    installUI(component) {
        component.addComponentChangeListener(this);
        component.addPropertyChangeListener(this.compHandler);
        component.addDocumentChangedListener(this.handler);
        component.setId("cmln-" + this.createId());
        this.installListeners(component);
        component.setLayoutManager(this.layoutManager);
        component.setHierarchyManager(this.hierarchyManager);
        this.createHtml(component);
        this.installDefaults(component);
        this.installModels(component);
        component.addPropertyChangeListener(this);
        if (component.visible) {
            component.fireComponentVisible();
        } else {
            component.fireComponentHide();
        }
        component.addComponentChangeListener(this.panelPluginHandler);
        component.addDocumentChangedListener(this.panelPluginHandler);
    }

    uninstallUI(component) {
        component.removeComponentChangeListener(this);
        component.removePropertyChangeListener(this.compHandler);
        component.removeDocumentChangedListener(this.handler);
        this.uninstallListeners(component);
        this.uninstallDefaults(component);
        component.removeComponentChangeListener(this.panelPluginHandler);
        component.removeDocumentChangedListener(this.panelPluginHandler);
    }

    installDefaults(component) {
        if (typeof component.getTabContainer !== "function" || typeof component.setTabContainer !== "function") {
            return;
        }

        let tabContainer = component.getTabContainer();
        if (tabContainer == null) {
            tabContainer = new TabContainer();
            component.setTabContainer(tabContainer);
        } else {
            component.setTabContainer(tabContainer);
        }

        this.ensureTabContainerHtml(component, tabContainer);
        assertRequiredRoles("TabbedPane", component.getHtml(), [
            "tabs-container",
            "workspace-container",
            "tabs-overflow-trigger"
        ]);

        if (typeof component.getSelectedModel === "function"
            && component.getSelectedModel() == null
            && typeof tabContainer.getSelectedModel === "function") {
            component.setSelectedModel(tabContainer.getSelectedModel());
        }
    }

    uninstallDefaults(component) {
        if (typeof component.setTabContainer === "function") {
            component.setTabContainer(null);
        }
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    getDefaultSelectorOfEditorSpace() {
        return '[data-ym-role="workspace-container"]';
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === "SELECTED_MODEL_CHANGED") {
            let oldModel = propertyEvent.getOldValue();
            if (oldModel != null && typeof oldModel.removeStateChangedListener === "function") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            if (newModel != null && typeof newModel.addStateChangedListener === "function") {
                newModel.addStateChangedListener(this);
            }
        }
    }

    stateChanged() {
        if (this.tabbedPane != null && typeof this.tabbedPane.transform === "function") {
            this.tabbedPane.transform(this.tabbedPane);
        }
    }

}

class TabbedPluginHandler {

    componentVisible(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let accept = this.checkAcceptBehavior(component, true, inserted, true);
        let subscribe = this.checkSubscribeBehavior(component, true, inserted, true);
        this.traceLifecycle(component, "TABBED_UI_COMPONENT_VISIBLE", true, inserted, accept, subscribe);
        if (!inserted) {
            return;
        }
        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    componentHidden(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let accept = this.checkAcceptBehavior(component, false, inserted, true);
        let subscribe = this.checkSubscribeBehavior(component, false, inserted, true);
        this.traceLifecycle(component, "TABBED_UI_COMPONENT_HIDDEN", false, inserted, accept, subscribe);
        if (!inserted) {
            return;
        }
        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    insert(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.checkAcceptBehavior(component, visible, true, true);
        let subscribe = this.checkSubscribeBehavior(component, visible, true, true);
        this.traceLifecycle(component, "TABBED_UI_HTML_INSERTED", visible, true, accept, subscribe);
        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    remove(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.checkAcceptBehavior(component, visible, false, true);
        let subscribe = this.checkSubscribeBehavior(component, visible, false, true);
        this.traceLifecycle(component, "TABBED_UI_HTML_REMOVED", visible, false, accept, subscribe);
        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    sendAccept(component, state) {
        if (component.getStateAccept() === state) {
            return;
        }
        component.setStateAccept(state);
        let sender = component.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return;
        }
        sender.sendMessage(this.buildJobAccept(component.getName(), state));
    }

    sendSubscribe(component, state) {
        if (component.getStateSubscribe() === state) {
            return;
        }
        component.setStateSubscribe(state);
        let sender = component.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return;
        }
        sender.sendMessage(this.buildJobSubscribe(component.getName(), state));
    }

    buildJobAccept(name, state) {
        return {
            head: "job",
            body: {
                name: SET_PLUGIN_ACCEPTING_MESSAGES,
                meta: {
                    state: state,
                    name: name
                },
                priority: 1
            }
        };
    }

    buildJobSubscribe(name, state) {
        return {
            head: "job",
            body: {
                name: SET_PLUGIN_SUBSCRIPTIONS_ENABLED,
                meta: {
                    state: state,
                    name: name
                },
                priority: 1
            }
        };
    }

    checkAcceptBehavior(plugin, visible, inserted) {
        if (!inserted) {
            return false;
        }
        return visible;
    }

    checkSubscribeBehavior(plugin, visible, inserted) {
        if (!inserted) {
            return false;
        }
        return visible;
    }

    traceLifecycle(component, markerName, visible, inserted, accept, subscribe) {
        let componentId = typeof component.getId === "function" ? component.getId() : undefined;
        let componentName = typeof component.getName === "function" ? component.getName() : undefined;
        let stateAccept = typeof component.getStateAccept === "function" ? component.getStateAccept() : undefined;
        let stateSubscribe = typeof component.getStateSubscribe === "function" ? component.getStateSubscribe() : undefined;

        traceLifecycleLocal(markerName, {
            componentId: componentId,
            pluginName: componentName,
            visible: visible,
            inserted: inserted,
            inContainer: true,
            accept: accept,
            subscribe: subscribe,
            stateAccept: stateAccept,
            stateSubscribe: stateSubscribe
        });
    }

}
