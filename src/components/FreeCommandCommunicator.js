export default class FreeCommandCommunicator {

    constructor(sender) {
        this.sender = sender;
    }

    communication(command, data) {
        this.sender.sendMessage({
            head: 'job',
            body: {
                name: command,
                meta: data,
                priority: 1
            }
        });
    }

}