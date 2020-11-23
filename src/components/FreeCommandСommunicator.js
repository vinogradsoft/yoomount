/* 
 * To change this license header, choose License Headers in Project Properties.
 * To change this template file, choose Tools | Templates
 * and open the template in the editor.
 */




export default class FreeCommandСommunicator {

    constructor(sender) {
        this.sender = sender;
    }

    communication(command, data) {
        let message = {
            head: 'job',
            body: {
                name: command,
                meta: data,
                priority: 1
            }
        };

        this.sender.sendMessage(message);
    }

}