import ComponentUI from "./ComponentUI";
import $ from "../../utils/DOMUtils.js";

var ui = null;
export default class PluginUI extends ComponentUI {

    constructor() {
        super();
    }

    static createUi(component) {
        if (ui == null) {
            ui = new PluginUI();
            return ui;
        }
        return ui;
    }

    installUI(component) {
        component.addComponentChangeListener(this);
        component.addPropertyChangeListener(this.compHandler);
        component.addDocumentChangedListener(this.handler);
        let id = this.createId();
        component.setID('cmln-' + id);
        this.installListeners(component);
        component.setLayoutManager(this.layoutManager);
        component.setHierarchyManager(this.hierarchyManager);
        this.installModels(component);
        this.createHtml(component);
    }

    uninstallUI(component) {
        component.removeComponentChangeListener(this);
        component.removePropertyChangeListener(this.compHandler);
        component.removeDocumentChangedListener(this.handler);
        this.uninstallListeners(component);
    }

    installListeners(component) {
        component.addPropertyChangeListener(this);
    }

    uninstallListeners(component) {
        component.removePropertyChangeListener(this);
    }

    htmlInserted(component) {
        let plugin = component.getPlugin();
        if (Reflect.has(plugin, 'onEventListeners')) {
            plugin.onEventListeners();
        }
        let visible = component.isVisible();

        let accept = this.checkAcceptBehavior(plugin, visible, true, true);
        let subscribe = this.checkSubscribeBehavior(plugin, visible, true, true);

        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    htmlRemoved(component) {
        let plugin = component.getPlugin();
        if (Reflect.has(plugin, 'offEventListeners')) {
            plugin.offEventListeners();
        }
        let visible = component.isVisible();

        let accept = this.checkAcceptBehavior(plugin, visible, false, true);
        let subscribe = this.checkSubscribeBehavior(plugin, visible, false, true);

        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === 'PLUGIN_CHANGED') {
            let comp = propertyEvent.getSource();
            let oldPlugin = propertyEvent.getOldValue();
            let plugin = propertyEvent.getNewValue();
            let sender = comp.getSender();
            let inserted = comp.isDocumentInserted();
            let visible = comp.isVisible();

            if (oldPlugin != null) {
                oldPlugin.terminate(comp);

                let accept = this.checkAcceptBehavior(oldPlugin, visible, inserted, false);
                let subscribe = this.checkSubscribeBehavior(oldPlugin, visible, inserted, false);

                if (comp.getStateAccept() !== accept) {
                    let jobAccept = this.buildJobAccept(oldPlugin.getName(), accept);
                    sender.sendMessage(jobAccept);
                }

                if (comp.getStateSubscribe() !== subscribe) {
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

    componentVisible(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let plugin = component.getPlugin();

        if (Reflect.has(plugin, 'componentVisible')) {
            plugin.componentVisible(event);
        } else {
            super.componentVisible(event);
        }

        let accept = this.checkAcceptBehavior(plugin, true, inserted, true);
        let subscribe = this.checkSubscribeBehavior(plugin, true, inserted, true);

        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    componentHidden(event) {
        let component = event.getSource();
        let inserted = component.isDocumentInserted();
        let plugin = component.getPlugin();

        if (Reflect.has(plugin, 'componentHidden')) {
            plugin.componentHidden(event);
        } else {
            super.componentHidden(event);
        }

        let accept = this.checkAcceptBehavior(plugin, false, inserted, true);
        let subscribe = this.checkSubscribeBehavior(plugin, false, inserted, true);

        this.sendAccept(component, accept);
        this.sendSubscribe(component, subscribe);
    }

    sendAccept(component, state) {
        if (component.getStateAccept() === state) {
            return;
        }
        component.setStateAccept(state);

        let sender = component.getSender();
        let plugin = component.getPlugin();
        let job = this.buildJobAccept(plugin.getName(), state);

        sender.sendMessage(job);
    }

    sendSubscribe(component, state) {
        if (component.getStateSubscribe() === state) {
            return;
        }
        component.setStateSubscribe(state);

        let sender = component.getSender();
        let plugin = component.getPlugin();
        let job = this.buildJobSubscribe(plugin.getName(), state);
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
        if (Reflect.has(plugin, 'getAcceptBehavior')) {
            return plugin.getAcceptBehavior(visible, inserted, inContainer);
        }

        if (!inserted) {
            return false;
        }
        return visible;
    }

    checkSubscribeBehavior(plugin, visible, inserted, inContainer) {
        if (Reflect.has(plugin, 'getSubscribeBehavior')) {
            return plugin.getSubscribeBehavior(visible, inserted, inContainer);
        }

        if (!inserted) {
            return false;
        }
        return visible;
    }

    createHtml(component) {
        let plugin = component.getPlugin();
        component.html = $(plugin.getHtml()).attr('id', component.getID());
    }

    /**
     * Return native DOM element for jQuery compatibility with legacy plugins
     */
    getHtml(component) {
        let domEl;
        if (component.isDocumentInserted()) {
            domEl = document.getElementById(component.getID());
        } else {
            // Return the native element from DomElement
            domEl = component.html ? component.html.get() : null;
        }
        return domEl;
    }

    getDefaultSpaceSelector(component) {
        let plugin = component.getPlugin();
        if (Reflect.has(plugin, 'getIndicateChilds')) {
            return plugin.getIndicateChilds();
        }
        return '';
    }

}