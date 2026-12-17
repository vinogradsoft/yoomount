// Только для демонстрации на быстром соединении. Задерживаем один запрос
// регистрации. Команды пользователя сразу уходят в обычный Worker.
export class PausableQueue extends Yoomount.bus.WorkerQueueTransport {
    constructor(url, target, pause, skip) {
        super({workerUrl: url});
        this.target = target;
        this.pause = pause;
        this.skip = skip;
    }

    postMessage(message) {
        const {name, meta} = message.body;
        if (name !== Yoomount.bus.REGISTER_PLUGIN || meta.target?.instanceId !== this.target.instanceId ||
            !this.pause.checked) {
            super.postMessage(message);
            return;
        }

        this.skip.hidden = false;
        const resume = () => {
            clearTimeout(timer);
            this.skip.hidden = true;
            this.skip.onclick = null;
            this.pause.onchange = null;
            super.postMessage(message);
        };
        const timer = setTimeout(resume, 5000);
        this.skip.onclick = resume;
        this.pause.onchange = resume;
    }
}
