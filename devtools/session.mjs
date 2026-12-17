// Each panel owns a bounded history. The application's recorder and queue remain untouched.
export class InspectionSession {
    constructor(api, editor, {limit = 200, allowReplay = []} = {}) {
        if (!Number.isInteger(limit) || limit < 1 || limit > 5000) {
            throw new RangeError("limit must be an integer from 1 to 5000");
        }
        if (!Array.isArray(allowReplay) || allowReplay.some(name => typeof name !== "string" || !name.trim())) {
            throw new TypeError("allowReplay must contain exact command names");
        }
        this.api = api;
        this.editor = editor;
        const {app} = api.app.createBootstrapDebugApi();
        this.runtime = app.createRuntimeDebugApi(() => editor);
        this.plugins = app.createPluginRuntimeDebugApi(() => editor);
        this.allowed = new Set(allowReplay);
        this.limit = limit;
        this.sequence = 0;
        this.records = [];
        this.selected = new Set();
        this.paused = false;
        this.playing = false;
        this.closed = false;
        this.drag = null;
        this.status = "";
    }

    start(refresh) {
        this.stop = this.editor.bus.observeMessages(({phase, ts, payload}) => {
            if (this.paused || this.closed) return;
            const send = phase === "send";
            const descriptor = send
                ? this.api.bus.classifyBusEnvelope(payload)
                : this.api.bus.classifyBusMessage(payload);
            const record = {
                ...descriptor,
                id: ++this.sequence,
                ts,
                phase,
                payload,
                causality: this.api.bus.resolveBusMessageCausality(payload) ?? {},
                raw: send ? payload : undefined,
                replaying: this.playing
            };
            this.records.push(record);
            while (this.records.length > this.limit) this.selected.delete(this.records.shift().id);
            refresh();
        });
    }

    clear() {
        this.records.length = 0;
        this.selected.clear();
        this.status = "";
        this.drag = null;
    }

    close() {
        this.closed = true;
        this.stop?.();
        this.clear();
    }

    canReplay(record) {
        const body = record.raw?.body;
        if (
            record.phase !== "send" ||
            record.replaying ||
            record.transient ||
            record.raw?.head !== "job" ||
            body?.family !== "command" ||
            !this.allowed.has(body.name)
        )
            return false;
        const policy = this.editor.bus.getReplayConfig();
        return !policy?.allow?.length || policy.allow.includes(body.name);
    }

    commands() {
        return this.records.filter(record => this.canReplay(record));
    }

    async replay() {
        if (this.playing || this.closed) return;
        const steps = this.commands().filter(row => this.selected.has(row.id));
        if (!steps.length || steps.length !== this.selected.size) {
            this.status = "Выберите доступные команды для повтора.";
            return;
        }
        const options = {allow: [...new Set(steps.map(row => row.raw.body.name))], delayMs: 0};
        const {bus} = this.editor;
        this.playing = true;
        try {
            const check = this.api.bus.createBusReplayPreflight(bus, steps, options);
            if (!check.ok || check.skipped.length || check.replayableCount !== steps.length) {
                this.status = "Проверка не пройдена. Проверьте адреса, обработчики и правила повтора.";
                return;
            }
            const result = await this.api.bus.replayBusRecords(bus, steps, options);
            this.status = result.ok ? "Команд отправлено — " + result.replayedCount : "Шина отклонила повтор.";
        } catch (error) {
            this.status = "Повтор прерван. " + error.message;
        } finally {
            this.playing = false;
        }
    }
}
