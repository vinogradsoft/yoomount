export default class PropertySupport {

    constructor() {
        this.listeners = new Map();
    }

    addPropertyChangeListener(listener, propName = 'all') {

        let listenerData = this.listeners.get(propName);

        if (typeof listenerData === "undefined") {
            listenerData = [];
            listenerData.push(listener);
            this.listeners.set(propName, listenerData);
            return;
        }
        listenerData.push(listener);
    }

    removePropertyChangeListener(listener) {
        this.listeners.forEach(function (value, key, map) {
            let idx = value.indexOf(listener);
            if (idx !== -1) {
                value.splice(idx, 1);
            }
        });
    }

    executeEvent(event) {
        let name = event.getPropertyName();
        let listener = this.listeners.get(name);
        let listenerSubscribeAll = this.listeners.get('all');

        if (typeof listenerSubscribeAll !== "undefined") {
            for (let index = 0; index < listenerSubscribeAll.length; ++index) {
                listenerSubscribeAll[index].firePropertyChange(event);
            }
        }
        if (typeof listener !== "undefined") {
            for (let index = 0; index < listener.length; ++index) {
                listener[index].firePropertyChange(event);
            }
        }

    }
}