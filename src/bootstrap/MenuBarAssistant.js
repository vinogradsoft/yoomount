import MenuItem from "../components/MenuItem";
import PopUpMenu from "../components/PopUpMenu";
import MenuBarItem from "../components/MenuBarItem";

export default class MenuBarAssistant {

    constructor() {
        this.originParams;
        this.listeners = new Map();
        this.mapFactory = new Map();
        this.mapFactory.set('MenuItem', MenuItem);
        this.mapFactory.set('PopUpMenu', PopUpMenu);
        this.mapFactory.set('MenuBarItem', MenuBarItem);
        this.execVisitor;
    }

    nextMenuItem() {
        if (this.path.length == 0) {
            return;
        }
        let removed = this.path.splice(0, 1)[0];
        return removed;
    }

    getNextMenuItem() {
        if (this.path.length == 0) {
            return;
        }
        return this.path[0];
    }

    getExec() {
        return this.execVisitor;
    }

    setExec(visitor) {
        this.execVisitor = visitor;
    }

    getExecutionParams() {
        return this.originParams;
    }

    setExecutionParams(execParams) {
        let path = execParams.path;
        this.path = path.split('/');
        this.originParams = execParams;
    }

    size() {
        return this.path.length;
    }

    create(params) {
        let componentProto = this.mapFactory.get(params);
        return new componentProto();
    }

    external(component) {
        this.strategy.external(component, this);
    }

    setStrategy(strategy) {
        this.strategy = strategy;
    }

    getStrategy() {
        return this.strategy;
    }

    addFactoryListener(l) {
        this.listeners.set(l, l);
    }

    removeFactoryListener(l) {
        this.listeners.delete(l);
    }

    fireUpdate(evt) {
        for (let [key, listener] of this.listeners) {
            listener.menuItemUpdated(evt);
        }
    }

    fireCreate(evt) {
        for (let [key, listener] of this.listeners) {
            listener.menuItemCreated(evt);
        }
    }

    fireRemove(evt) {
        for (let [key, listener] of this.listeners) {
            listener.menuItemRemoved(evt);
        }
    }
}