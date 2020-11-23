import ComponentUI from "./ComponentUI";
import $ from "jquery";


var ui = null;
export default class PluginUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(comp) {
        if (ui == null) {
            ui = new PluginUI();
            return ui;
        }
        return ui;
    }

    installUI(comp) {
        comp.addComponentChengeListener(this);
        comp.addPropertyChengeListener(this.compHandler);
        comp.addDocumentChangedListener(this.handler);
        let id = this.createId();
        comp.setID('cmln-' + id);
        this.installListeners(comp);
        comp.setLayoutManager(this.layoutManager);
        comp.setHierarchyManager(this.hierarchyManager);
        this.installModels(comp);
        this.createHtml(comp);
    }

    uninstallUI(comp) {
        comp.removeComponentChengeListener(this);
        comp.removePropertyChengeListener(this.compHandler);
        comp.removeDocumentChangedListener(this.handler);
        this.uninstallListeners(comp);
    }

    installListeners(comp) {
        comp.addPropertyChengeListener(this);
    }

    uninstallListeners(comp) {
        comp.removePropertyChengeListener(this);
    }

    htmlInserted(comp) {
        let plugin = comp.getPlugin();
        if (Reflect.has(plugin, 'onEventListeners')) {
            plugin.onEventListeners();
        }
        let visible = comp.isVisible();

        let accept = this.checkAcceptBehavior(plugin, visible, true, true);
        let subscribe = this.checkSubscribeBehavior(plugin, visible, true, true);

        this.sendAccept(comp, accept);
        this.sendSubscribe(comp, subscribe);
    }

    htmlRemoved(comp) {
        let plugin = comp.getPlugin();
        if (Reflect.has(plugin, 'offEventListeners')) {
            plugin.offEventListeners();
        }
        let visible = comp.isVisible();

        let accept = this.checkAcceptBehavior(plugin, visible, false, true);
        let subscribe = this.checkSubscribeBehavior(plugin, visible, false, true);

        this.sendAccept(comp, accept);
        this.sendSubscribe(comp, subscribe);
    }

    firePropertyChange(proppertyEvent) {
        let name = proppertyEvent.getPropertyName();
        if (name == 'PLUGIN_CHANGED') {
            let comp = proppertyEvent.getSource();
            let oldPlugin = proppertyEvent.getOldValue();
            let plugin = proppertyEvent.getNewValue();
            let sender = comp.getSender();
            let inserted = comp.isDocumentInserted();
            let visible = comp.isVisible();

            if (oldPlugin != null) {
                oldPlugin.terminate(comp);

                let accept = this.checkAcceptBehavior(oldPlugin, visible, inserted, false);
                let subscribe = this.checkSubscribeBehavior(oldPlugin, visible, inserted, false);

                if (comp.getStateAccept() != accept) {
                    let jobAccept = this.buildJobAccept(oldPlugin.getName(), accept);
                    sender.sendMessage(jobAccept);
                }

                if (comp.getStateSubscribe() != subscribe) {
                    let jobSubscribe = this.buildJobSubscribe(oldPlugin.getName(), subscribe);
                    sender.sendMessage(jobSubscribe);
                }
            }

            if (plugin != null) {
                plugin.init(comp);

//                let accept = this.checkAcceptBehavior(plugin, visible, inserted, true);
//                let subscribe = this.checkSubscribeBehavior(plugin, visible, inserted, true);
//
//                comp.setStsteAccept(accept);
//                let jobAccept = this.buildJobAccept(plugin.getName(), accept);
//                sender.sendMessage(jobAccept);
//
//                comp.setStsteSubscribe(subscribe);
//                let jobSubscribe = this.buildJobSubscribe(plugin.getName(), subscribe);
//                sender.sendMessage(jobSubscribe);
            }
        }
    }

    componentVisible(e) {
        let comp = e.getSource();
        let inserted = comp.isDocumentInserted();
        let plugin = comp.getPlugin();

        if (Reflect.has(plugin, 'componentVisible')) {
            plugin.componentVisible(e);
        } else {
            super.componentVisible(e);
        }

        let accept = this.checkAcceptBehavior(plugin, true, inserted, true);
        let subscribe = this.checkSubscribeBehavior(plugin, true, inserted, true);

        this.sendAccept(comp, accept);
        this.sendSubscribe(comp, subscribe);
    }

    componentHiden(e) {
        let comp = e.getSource();
        let inserted = comp.isDocumentInserted();
        let plugin = comp.getPlugin();

        if (Reflect.has(plugin, 'componentHiden')) {
            plugin.componentHiden(e);
        } else {
            super.componentHiden(e);
        }

        let accept = this.checkAcceptBehavior(plugin, false, inserted, true);
        let subscribe = this.checkSubscribeBehavior(plugin, false, inserted, true);

        this.sendAccept(comp, accept);
        this.sendSubscribe(comp, subscribe);
    }

    sendAccept(comp, state) {
        if (comp.getStateAccept() == state) {
            return;
        }
        comp.setStateAccept(state);

        let sender = comp.getSender();
        let plugin = comp.getPlugin();
        let job = this.buildJobAccept(plugin.getName(), state);

        sender.sendMessage(job);
    }

    sendSubscribe(comp, state) {
        if (comp.getStateSubscribe() == state) {
            return;
        }
        comp.setStateSubscribe(state);

        let sender = comp.getSender();
        let plugin = comp.getPlugin();
        let job = this.buildJobSubscribe(plugin.getName(), state);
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
        if (Reflect.has(plugin, 'getAcceptBehavior')) {
            return plugin.getAcceptBehavior(visible, inserted, inContainer);
        }

        if (!inserted) {
            return false;
        }
        if (!visible) {
            return false;
        }
        return true;
    }

    checkSubscribeBehavior(plugin, visible, inserted, inContainer) {
        if (Reflect.has(plugin, 'getSubscribeBehavior')) {
            return plugin.getSubscribeBehavior(visible, inserted, inContainer);
        }

        if (!inserted) {
            return false;
        }
        if (!visible) {
            return false;
        }
        return true;
    }

    createHtml(comp) {
        let plugin = comp.getPlugin();
        comp.html = $(plugin.getHtml()).attr('id', comp.getID());
    }

    getDefaultChildsIndicate(comp) {
        let plugin = comp.getPlugin();
        if (Reflect.has(plugin, 'getIndicateChilds')) {
            return plugin.getIndicateChilds();
        }
        return '';
    }

}