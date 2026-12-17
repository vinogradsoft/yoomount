class WordCounter extends Yoomount.bus.DomBoundExternalPlugin {
    constructor({instanceId}) {
        super({
            pluginId: "WordCounter",
            instanceId,
            html: `<section class="notes">
                       <label for="draft">Заметка</label>
                       <textarea id="draft" rows="7" placeholder="Напишите пару слов"></textarea>
                       <output aria-live="polite"></output>
                   </section>`
        });
        this.text = "Первое предложение";
    }

    onMount(element) {
        const field = element.querySelector("textarea");
        const output = element.querySelector("output");
        const update = () => {
            this.text = field.value;
            const words = this.text.match(/\S+/gu) ?? [];
            output.textContent = `Слов в заметке — ${words.length}`;
        };
        field.value = this.text;
        update();
        field.addEventListener("input", update);
        this.detach = () => field.removeEventListener("input", update);
    }

    onUnmount() {
        this.detach();
    }
}

window.WordCounter = {createPlugin: context => new WordCounter(context)};
