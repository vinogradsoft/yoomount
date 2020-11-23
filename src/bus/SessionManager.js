import Session from "./Session";

export default class SessionManager {

    constructor(sender) {
        this.sender = sender;
        this.sessions = new Map();
    }

    sessionInit(event) {
        let id = event.meta.id;
        let session = new Session(event.meta, this.sender);
        this.sessions.set(id, session);
    }

    addTask(event) {
        let id = event.sessionId;
        let session = this.sessions.get(id);
        session.addTask(event);
    }

    sessionFinal(event) {
        let id = event.meta;
        let session = this.sessions.get(id);
        session.final();
    }

    activity(event) {
        let id = event.sessionId;
        let session = this.sessions.get(id);
        if (!session.activity(event)) {
            this.sessions.delete(id);
        }
    }

}

