

export default class Snapshot {

    constructor(time, state, messageKey) {
        this.time = time;
        this.state = state;
        this.mKey = messageKey;
    }

    getTime() {
        return this.time;
    }

    getState() {
        return this.state;
    }

    getMessageKey() {
        return this.mKey;
    }
}