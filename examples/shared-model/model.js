// Данные за неделю и выбранный день. Модель ничего не знает о способах отображения.
export class Week extends Yoomount.components.AbstractModel {
    #days;
    #selected = 0;

    constructor(days) {
        super();
        if (!days.length) throw new Error("Добавьте хотя бы один день");
        this.#days = days.map(day => Object.freeze({...day}));
    }

    get length() { return this.#days.length; }
    get selected() { return this.#selected; }

    getDay(index = this.#selected) {
        return this.#days[index];
    }

    select(index) {
        if (!Number.isInteger(index) || !this.#days[index] || index === this.#selected) return false;
        this.#selected = index;
        this.fireStateChanged();
        return true;
    }

    setEvening(value) {
        const day = this.getDay();
        if (!Number.isInteger(value) || value < day.low || value > day.high || value === day.evening) {
            return false;
        }
        this.#days[this.#selected] = Object.freeze({...day, evening: value});
        this.fireStateChanged();
        return true;
    }
}
