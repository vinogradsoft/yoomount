

export default class Session {

    constructor(id, sender) {
        this.id = id;
        this.sender = sender;
        this.tasks = new Map();
        this.pluginNames = [];
        this.flagFinal = false;

        let message = {
            head: 'job',
            body: {
                name: 'SESSION_START',
                meta: id,
                priority: 1
            }
        };
        this.sender.sendMessage(message);
    }

    addTask(event) {
        this.tasks.set(event.meta.name, event.meta);
    }

    activity(event) {
        let name = event.meta.name;
        this.tasks.delete(name);
        this.pluginNames.push({name: name, activity: event.name});

        if (this.tasks.size == 0 && this.flagFinal) {
            let finalMessage = {
                head: 'job',
                body: {
                    name: 'SESSION_END',
                    meta: {sessionId: this.id, history: this.pluginNames},
                    priority: 1
                }
            };
            this.sender.sendMessage(finalMessage);
            return false;
        }
        return true;
    }

    final() {
        this.flagFinal = true;
    }

}

