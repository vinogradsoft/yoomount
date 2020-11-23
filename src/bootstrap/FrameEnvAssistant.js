import TopBar from "../components/TopBar";
import MenuBar from "../components/MenuBar";
import Instruments from "../components/Instruments";
import CssFactory from "./CssFactory";
import ComponentFactory from "./ComponentFactory";

export default class FrameEnvAssistant {

    constructor() {
        this.env;
        this.factories = new Map();
        this.factories.set('component', ComponentFactory);
        this.listeners = new Map();
    }

    getEnvironment() {
        return this.env;
    }

    setEnvironment(env) {
        this.env = env;
    }

    getFactories() {
        return this.factories;
    }

    create(params) {
        let componentFactoryProto = this.factories.get('component');
        let componentFactory = new componentFactoryProto();
        let component = componentFactory.create(params);
        return component;
    }

    addFactoryListener(l) {
        this.listeners.set(l, l);
    }

    removeFactoryListener(l) {
        this.listeners.delete(l);
    }

    fireCreatedStart(evt) {
        for (let [key, listener] of this.listeners) {
            listener.start(evt);
        }
    }

    fireCreate(evt) {
        for (let [key, listener] of this.listeners) {
            listener.componentCreated(evt);
        }
    }

    fireCreatedComplete(evt) {
        for (let [key, listener] of this.listeners) {
            listener.complete(evt);
        }
    }
}