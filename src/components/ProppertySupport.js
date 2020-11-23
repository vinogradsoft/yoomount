export default class ProppertySupport {

    constructor() {
        this.listeners = new Map();
    }

    addPropertyChengeListener(listener, propName = 'all') {

        var l = this.listeners.get(propName);

        if (typeof l === "undefined") {
            l = [];
            l.push(listener);
            this.listeners.set(propName, l);
            return;
        }
        l.push(listener);
    }

    removePropertyChengeListener(listener) {
        this.listeners.forEach(function (value, key, map) {
            var idx = value.indexOf(listener);
            if (idx !== -1) {
                value.splice(idx, 1);
            }
        });
    }

    executEvent(evt) {
        var name = evt.getPropertyName();
        var l = this.listeners.get(name);
        var all = this.listeners.get('all');

        if (typeof all !== "undefined") {
            for (var index = 0; index < all.length; ++index) {
                all[index].firePropertyChange(evt);
            }
        }
        if (typeof l !== "undefined") {
            for (var index = 0; index < l.length; ++index) {
                l[index].firePropertyChange(evt);
            }
        }

    }
}