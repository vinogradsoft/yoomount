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

    getSessionById(id) {
        if (typeof id === 'undefined' || id == null) {
            return null;
        }
        return this.sessions.get(id) || null;
    }

    addTask(event) {
        let id = event.sessionId;
        let session = this.getSessionById(id);
        if (session == null) {
            return false;
        }
        session.addTask(event);
        return true;
    }

    sessionFinal(event) {
        let id = event.meta;
        let session = this.getSessionById(id);
        if (session == null) {
            return false;
        }
        session.final();
        return true;
    }

    activity(event) {
        let id = event.sessionId;
        let session = this.getSessionById(id);
        if (session == null) {
            return false;
        }
        if (!session.activity(event)) {
            this.sessions.delete(id);
            return false;
        }
        return true;
    }

}
