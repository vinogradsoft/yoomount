import ComponentUI from "./ComponentUI";
import {traceLifecycleLocal} from "../../bus/BusTrace";

export default class AbstractPanelUI extends ComponentUI {

    constructor() {
        super();
        this.panelPluginHandler = new PanelPluginHandler();
    }

    installUI(component) {
        super.installUI(component);
        component.addComponentChangeListener(this.panelPluginHandler);
        component.addDocumentChangedListener(this.panelPluginHandler);
//        console.log(this.panelPluginHandler);
    }

    uninstallUI(component) {
        super.uninstallUI(component);
        component.removeComponentChangeListener(this.panelPluginHandler);
        component.removeDocumentChangedListener(this.panelPluginHandler);
    }

    installModels(component) {
        let selectedModel = component.getSelectedModel();
        if (typeof selectedModel === "undefined") {
            selectedModel = this.createModel(component);
            component.setSelectedModel(selectedModel);
        }
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

}

class PanelPluginHandler {

    componentVisible(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let accept = this.checkAcceptBehavior(component, true, inserted, true);
        this.traceLifecycle(component, 'PANEL_UI_COMPONENT_VISIBLE', true, inserted, accept);
        if (!inserted) {
            return;
        }
        this.sendAccept(component, accept);
    }

    componentHidden(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let accept = this.checkAcceptBehavior(component, false, inserted, true);
        this.traceLifecycle(component, 'PANEL_UI_COMPONENT_HIDDEN', false, inserted, accept);
        if (!inserted) {
            return;
        }
        this.sendAccept(component, accept);
    }

    insert(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.checkAcceptBehavior(component, visible, true, true);
        this.traceLifecycle(component, 'PANEL_UI_HTML_INSERTED', visible, true, accept);
        this.sendAccept(component, accept);
    }

    remove(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.checkAcceptBehavior(component, visible, false, true);
        this.traceLifecycle(component, 'PANEL_UI_HTML_REMOVED', visible, false, accept);
        this.sendAccept(component, accept);
    }

    sendAccept(component, state) {
        if (component.getStateAccept() === state) {
            return;
        }
        component.setStateAccept(state);
        let sender = component.getSender();
        if (sender == null || typeof sender.sendMessage !== 'function') {
            return;
        }
        let job = this.buildJobAccept(component.getName(), state);
        sender.sendMessage(job);
    }

    sendSubscribe(component, state) {
        if (component.getStateSubscribe() === state) {
            return;
        }
        component.setStateSubscribe(state);
        let sender = component.getSender();
        if (sender == null || typeof sender.sendMessage !== 'function') {
            return;
        }
        let job = this.buildJobSubscribe(component.getName(), state);
        sender.sendMessage(job);
    }

    buildJobAccept(name, state) {
        return {
            head: 'job',
            body: {
                name: 'CHECK_BEHAVIOR_ACCEPT',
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
            head: 'job',
            body: {
                name: 'CHECK_BEHAVIOR_SUBSCRIBE',
                meta: {
                    state: state,
                    name: name
                },
                priority: 1
            }
        };
    }

    checkAcceptBehavior(plugin, visible, inserted, inContainer) {
        if (!inserted) {
            return false;
        }
        return visible;
    }

    checkSubscribeBehavior(plugin, visible, inserted, inContainer) {
        return visible;
    }

    traceLifecycle(component, markerName, visible, inserted, accept) {
        let componentId = typeof component.getID === 'function' ? component.getID() : undefined;
        let componentName = typeof component.getName === 'function' ? component.getName() : undefined;
        let stateAccept = typeof component.getStateAccept === 'function' ? component.getStateAccept() : undefined;
        let stateSubscribe = typeof component.getStateSubscribe === 'function' ? component.getStateSubscribe() : undefined;

        traceLifecycleLocal(markerName, {
            componentId: componentId,
            pluginName: componentName,
            visible: visible,
            inserted: inserted,
            inContainer: true,
            accept: accept,
            subscribe: undefined,
            stateAccept: stateAccept,
            stateSubscribe: stateSubscribe
        });
    }
}
