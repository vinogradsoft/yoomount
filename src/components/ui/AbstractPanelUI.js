import ComponentUI from "./ComponentUI";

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
        //  let subscribe = this.checkSubscribeBehavior(comp, true, inserted, true);
        this.sendAccept(component, accept);
        // this.sendSubscribe(comp, subscribe);
    }

    componentHidden(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let accept = this.checkAcceptBehavior(component, false, inserted, true);
//        let subscribe = this.checkSubscribeBehavior(comp, false, inserted, true);
        this.sendAccept(component, accept);
        // this.sendSubscribe(comp, subscribe);
    }

    insert(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.checkAcceptBehavior(component, visible, true, true);
        //  let subscribe = this.checkSubscribeBehavior(comp, visible, true, true);
        this.sendAccept(component, accept);
        // this.sendSubscribe(comp, subscribe);
    }

    remove(event) {
        let component = event.getSource();
        let visible = component.isVisible();
        let accept = this.checkAcceptBehavior(component, visible, false, true);
//        let subscribe = this.checkSubscribeBehavior(comp, visible, false, true);
        this.sendAccept(component, accept);
        // this.sendSubscribe(comp, subscribe);
    }

    sendAccept(component, state) {
        if (component.getStateAccept() === state) {
            return;
        }
        component.setStateAccept(state);
        let sender = component.getSender();
        let job = this.buildJobAccept(component.getName(), state);
        sender.sendMessage(job);
    }

    sendSubscribe(component, state) {
        if (component.getStateSubscribe() === state) {
            return;
        }
        component.setStateSubscribe(state);
        let sender = component.getSender();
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
        return visible;
    }

    checkSubscribeBehavior(plugin, visible, inserted, inContainer) {
        return visible;
    }
}