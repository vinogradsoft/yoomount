
export default class QueueFactory {

    constructor() {
    }

    create(uri) {
        let worker = new Worker(uri);
        return worker;
    }
}