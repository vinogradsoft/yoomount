import Event from "./Event";

export default class ActionEvent extends Event {

    constructor(source, actionCommand) {
        super(source);
        this.actionCommand = actionCommand;
    }

    getActionCommand() {
        return this.actionCommand;
    }

}