/* 
 * To change this license header, choose License Headers in Project Properties.
 * To change this template file, choose Tools | Templates
 * and open the template in the editor.
 */

export default class ToggleComponentCommunicator {

    constructor(sender) {
        this.sender = sender;
    }

    communication(command, data) {
        let initialCommand = 'TOGGLE_PLUGIN_IN_' + data.initial.toUpperCase();

        let message = {
            head: 'job',
            body: {
                name: initialCommand,
                meta: data,
                priority: 1
            }
        };

        this.sender.sendMessage(message);
    }

}