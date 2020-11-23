import ComponentUI from "./ComponentUI";

export default class AbstractPanelUI extends ComponentUI {

    constructor() {
        super();
        this.panelPluginHandler = new PanelPluginHandler();
    }

    installUI(comp) {
        super.installUI(comp);
        comp.addComponentChengeListener(this.panelPluginHandler);
        comp.addDocumentChangedListener(this.panelPluginHandler);
//        console.log(this.panelPluginHandler);
    }

    uninstallUI(comp) {
        super.uninstallUI(comp);
        comp.removeComponentChengeListener(this.panelPluginHandler);
        comp.removeDocumentChangedListener(this.panelPluginHandler);
    }

    installModels(comp) {
        let selModel = comp.getSelectedModel();
        if (typeof selModel === "undefined") {
            selModel = this.createModel(comp);
            comp.setSelectedModel(selModel);
        }
    }

    installListeners(comp) {
        comp.addPropertyChengeListener(this);
    }

    uninstallListeners(comp) {
        comp.removePropertyChengeListener(this);
    }

}

class PanelPluginHandler {

    constructor() {
    }

    componentVisible(e) {
        let comp = e.getSource();
        let inserted = comp.isDocumentInserted();
        let accept = this.checkAcceptBehavior(comp, true, inserted, true);
        //  let subscribe = this.checkSubscribeBehavior(comp, true, inserted, true);
        this.sendAccept(comp, accept);
        // this.sendSubscribe(comp, subscribe);
    }

    componentHiden(e) {
        let comp = e.getSource();
        let inserted = comp.isDocumentInserted();
        let accept = this.checkAcceptBehavior(comp, false, inserted, true);
//        let subscribe = this.checkSubscribeBehavior(comp, false, inserted, true);
        this.sendAccept(comp, accept);
        // this.sendSubscribe(comp, subscribe);
    }

    insert(e) {
        let comp = e.getSource();
        let visible = comp.isVisible();
        let accept = this.checkAcceptBehavior(comp, visible, true, true);
        //  let subscribe = this.checkSubscribeBehavior(comp, visible, true, true);
        this.sendAccept(comp, accept);
        // this.sendSubscribe(comp, subscribe);
    }

    remove(e) {
        let comp = e.getSource();
        let visible = comp.isVisible();
        let accept = this.checkAcceptBehavior(comp, visible, false, true);
//        let subscribe = this.checkSubscribeBehavior(comp, visible, false, true);
        this.sendAccept(comp, accept);
        // this.sendSubscribe(comp, subscribe);
    }

    sendAccept(comp, state) {
        if (comp.getStateAccept() === state) {
            return;
        }
        comp.setStateAccept(state);
        let sender = comp.getSender();
        let job = this.buildJobAccept(comp.getName(), state);
        sender.sendMessage(job);
    }

    sendSubscribe(comp, state) {
        if (comp.getStateSubscribe() === state) {
            return;
        }
        comp.setStateSubscribe(state);
        let sender = comp.getSender();
        let job = this.buildJobSubscribe(comp.getName(), state);
        sender.sendMessage(job);
    }

    buildJobAccept(name, state) {
        let job = {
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
        return job;
    }

    buildJobSubscribe(name, state) {
        let job = {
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
        return job;
    }

    checkAcceptBehavior(plugin, visible, inserted, inContainer) {
        return visible;
    }

    checkSubscribeBehavior(plugin, visible, inserted, inContainer) {
        return visible;
    }
}