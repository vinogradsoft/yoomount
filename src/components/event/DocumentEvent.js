import Event from "./Event";


export default class DocumentEvent extends Event {

    constructor(source, component, child) {
        super(source);
        this.component = component;
        this.child = child;
    }

    getComponent() {
        return this.component;
    }

    getChild() {
        return this.child;
    }

}